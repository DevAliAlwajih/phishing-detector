// Package httpapi validates requests and writes responses.
package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"strings"
	"time"

	"phishing-detector/backend/internal/analysis"
	"phishing-detector/backend/internal/config"
)

// Service is the only thing the HTTP layer needs from the analysis package.
type Service interface {
	Analyze(ctx context.Context, email, language string) (analysis.Result, bool, error)
}

type analyzeRequest struct {
	Email    string `json:"email"`
	Language string `json:"language,omitempty"`
}

type analyzeResponse struct {
	Verdict string   `json:"verdict"`
	Reasons []string `json:"reasons"`
	Advice  string   `json:"advice"`
	Partial bool     `json:"partial"`
}

type handler struct {
	service Service
	cfg     config.Config
	logger  *slog.Logger
	limiter *limiter
	slots   chan struct{} // limits concurrent analyses
}

func NewHandler(service Service, cfg config.Config, logger *slog.Logger) http.Handler {
	h := &handler{
		service: service,
		cfg:     cfg,
		logger:  logger,
		limiter: newLimiter(cfg.RatePerMinute, time.Minute),
		slots:   make(chan struct{}, cfg.MaxConcurrent),
	}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/analyze", h.analyze)
	return mux
}

func (h *handler) analyze(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	id := requestID()
	status, emailBytes := http.StatusOK, 0

	// Log metadata only. Never log the email content.
	defer func() {
		h.logger.Info("analyze", "request_id", id, "status", status,
			"email_bytes", emailBytes, "duration_ms", time.Since(start).Milliseconds())
	}()

	fail := func(code int, message string) {
		status = code
		writeJSON(w, code, map[string]string{"error": message, "request_id": id})
	}

	// The checks run from cheapest to most expensive.
	if !h.limiter.allow(clientIP(r)) {
		w.Header().Set("Retry-After", "60")
		fail(http.StatusTooManyRequests, "Too many requests. Try again in a minute.")
		return
	}

	// Requiring JSON also stops plain cross-site form posts.
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" {
		fail(http.StatusUnsupportedMediaType, "Content-Type must be application/json.")
		return
	}

	req, err := decode(http.MaxBytesReader(w, r.Body, h.cfg.MaxBodyBytes))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			fail(http.StatusRequestEntityTooLarge, "The request is too large.")
			return
		}
		fail(http.StatusBadRequest, "Invalid JSON request.")
		return
	}

	emailBytes = len(req.Email)
	if strings.TrimSpace(req.Email) == "" {
		fail(http.StatusBadRequest, "The email text is empty.")
		return
	}
	if emailBytes > h.cfg.MaxEmailBytes {
		fail(http.StatusRequestEntityTooLarge, "The email text is too large.")
		return
	}

	lang := req.Language
	if lang == "" {
		lang = "en"
	}
	if lang != "en" && lang != "ar" {
		fail(http.StatusBadRequest, "Unsupported language. Must be 'en' or 'ar'.")
		return
	}

	select {
	case h.slots <- struct{}{}:
		defer func() { <-h.slots }()
	default:
		fail(http.StatusServiceUnavailable, "The server is busy. Do not treat the email as safe.")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), h.cfg.AnalyzeTimeout)
	defer cancel()

	result, partial, err := h.service.Analyze(ctx, req.Email, lang)
	if err != nil {
		// The cause goes to the logs only. Model clients must keep email text out of errors.
		h.logger.Error("analysis failed", "request_id", id, "error", err)
		fail(http.StatusServiceUnavailable, "Analysis failed. Do not treat the email as safe.")
		return
	}

	verdict, defaultAdvice, ok := describe(result.Verdict, lang)
	if !ok {
		h.logger.Error("invalid verdict", "request_id", id, "verdict", int(result.Verdict))
		fail(http.StatusServiceUnavailable, "Analysis failed. Do not treat the email as safe.")
		return
	}
	advice := result.Advice
	if strings.TrimSpace(advice) == "" {
		advice = defaultAdvice
	}

	writeJSON(w, http.StatusOK, analyzeResponse{
		Verdict: verdict,
		Reasons: append([]string{}, result.Reasons...), // [] instead of null
		Advice:  advice,
		Partial: partial,
	})
}

// decode accepts exactly one JSON object with known fields.
func decode(body io.Reader) (analyzeRequest, error) {
	var req analyzeRequest
	dec := json.NewDecoder(body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&req); err != nil {
		return req, err
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		if err == nil {
			err = errors.New("unexpected data after the JSON object")
		}
		return req, err
	}
	return req, nil
}

func describe(v analysis.Verdict, language string) (name, advice string, ok bool) {
	if language == "ar" {
		switch v {
		case analysis.Phishing:
			return "phishing", "لا تنقر على الروابط، ولا تفتح المرفقات، ولا ترد على الرسالة. أبلغ عن البريد.", true
		case analysis.Suspicious:
			return "suspicious", "لا تنقر على الروابط. تحقّق عبر الموقع الرسمي مباشرة.", true
		case analysis.NoSignsFound:
			return "no_signs_found", "لم تُكتشف علامات تصيد، لكن هذا لا يثبت أن البريد آمن.", true
		default:
			return "", "", false
		}
	}
	switch v {
	case analysis.Phishing:
		return "phishing", "Do not click links, open attachments or reply. Report the email.", true
	case analysis.Suspicious:
		return "suspicious", "Do not click links. Verify through the official website.", true
	case analysis.NoSignsFound:
		return "no_signs_found", "No signs were found, but this does not prove the email is safe.", true
	default:
		return "", "", false
	}
}

// clientIP uses the connection address. X-Forwarded-For is ignored because
// any client can fake it.
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func requestID() string {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return "unavailable"
	}
	return hex.EncodeToString(b)
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body) // the client may have disconnected
}
