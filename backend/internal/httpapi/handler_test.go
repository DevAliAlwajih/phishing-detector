package httpapi

import (
	"bytes"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"phishing-detector/backend/internal/analysis"
	"phishing-detector/backend/internal/config"
	"phishing-detector/backend/internal/heuristics"
	"phishing-detector/backend/internal/llm"
)

func testConfig() config.Config {
	return config.Config{
		MaxBodyBytes: 64 * 1024, MaxEmailBytes: 20 * 1024,
		RatePerMinute: 100, MaxConcurrent: 2, AnalyzeTimeout: time.Second,
	}
}

func newTestHandler(model analysis.Analyzer, cfg config.Config, logs *bytes.Buffer) http.Handler {
	service := analysis.NewService(heuristics.Analyzer{}, model)
	return NewHandler(service, cfg, slog.New(slog.NewTextHandler(logs, nil)))
}

func send(h http.Handler, method, contentType, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/api/analyze", strings.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestAnalyzeEndpoint(t *testing.T) {
	const jsonType = "application/json"
	ok := llm.NewMock()
	down := llm.Mock{Err: errors.New("secret provider detail")}
	big := strings.Repeat("a", 20*1024)

	tests := []struct {
		name        string
		model       analysis.Analyzer
		method      string
		contentType string
		body        string
		wantStatus  int
		wantInBody  string
	}{
		{"clean", ok, "POST", jsonType, `{"email":"hello"}`, 200, `"verdict":"no_signs_found"`},
		{"rules flag link", ok, "POST", jsonType, `{"email":"http://192.0.2.1"}`, 200, `"verdict":"suspicious"`},
		{"model down with risk", down, "POST", jsonType, `{"email":"http://192.0.2.1"}`, 200, `"partial":true`},
		{"model down no risk", down, "POST", jsonType, `{"email":"hello"}`, 503, "Do not treat"},
		{"invalid verdict", llm.Mock{}, "POST", jsonType, `{"email":"hello"}`, 503, "Do not treat"},
		{"empty reasons is array", llm.Mock{Result: analysis.Result{Verdict: analysis.NoSignsFound}}, "POST", jsonType, `{"email":"hello"}`, 200, `"reasons":[]`},
		{"charset allowed", ok, "POST", "application/json; charset=utf-8", `{"email":"hello"}`, 200, "verdict"},
		{"wrong content type", ok, "POST", "text/plain", `{"email":"hello"}`, 415, "error"},
		{"wrong method", ok, "GET", jsonType, ``, 405, ""},
		{"broken json", ok, "POST", jsonType, `{"email":`, 400, "error"},
		{"unknown field", ok, "POST", jsonType, `{"email":"a","x":1}`, 400, "error"},
		{"two objects", ok, "POST", jsonType, `{"email":"a"}{"email":"b"}`, 400, "error"},
		{"blank email", ok, "POST", jsonType, `{"email":"   "}`, 400, "empty"},
		{"email at limit", ok, "POST", jsonType, `{"email":"` + big + `"}`, 200, "verdict"},
		{"email over limit", ok, "POST", jsonType, `{"email":"` + big + `a"}`, 413, "too large"},
		{"body over limit", ok, "POST", jsonType, `{"email":"` + strings.Repeat(big, 4) + `"}`, 413, "too large"},
		{"padding over limit", ok, "POST", jsonType, `{"email":"a"}` + strings.Repeat(" ", 70*1024), 413, "too large"},
		{"arabic language", ok, "POST", jsonType, `{"email":"hello","language":"ar"}`, 200, `"verdict":"no_signs_found"`},
		{"unsupported language", ok, "POST", jsonType, `{"email":"hello","language":"fr"}`, 400, "Unsupported language"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var logs bytes.Buffer
			rec := send(newTestHandler(tt.model, testConfig(), &logs), tt.method, tt.contentType, tt.body)

			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d, body: %s", rec.Code, tt.wantStatus, rec.Body)
			}
			if !strings.Contains(rec.Body.String(), tt.wantInBody) {
				t.Errorf("body %q does not contain %q", rec.Body, tt.wantInBody)
			}
			if strings.Contains(rec.Body.String(), "secret provider detail") {
				t.Error("provider error leaked to the client")
			}
		})
	}
}

func TestEmailIsNotLogged(t *testing.T) {
	var logs bytes.Buffer
	h := newTestHandler(llm.NewMock(), testConfig(), &logs)
	send(h, "POST", "application/json", `{"email":"PRIVATE-CODE-4821"}`)

	if strings.Contains(logs.String(), "PRIVATE-CODE-4821") {
		t.Errorf("email content found in logs: %s", logs.String())
	}
}

func TestRateLimit(t *testing.T) {
	cfg := testConfig()
	cfg.RatePerMinute = 2
	h := newTestHandler(llm.NewMock(), cfg, &bytes.Buffer{})

	for i, want := range []int{200, 200, 429} {
		req := httptest.NewRequest("POST", "/api/analyze", strings.NewReader(`{"email":"hi"}`))
		req.Header.Set("Content-Type", "application/json")
		// A new fake address each time must not bypass the limit.
		req.Header.Set("X-Forwarded-For", strings.Repeat("1", i+1))
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("request %d: status = %d, want %d", i+1, rec.Code, want)
		}
	}
}

func TestLimiterResetsAfterWindow(t *testing.T) {
	now := time.Unix(1000, 0)
	l := newLimiter(1, time.Minute)
	l.now = func() time.Time { return now }

	if !l.allow("a") || l.allow("a") || !l.allow("b") {
		t.Fatal("limit must apply per client")
	}
	now = now.Add(time.Minute)
	if !l.allow("a") {
		t.Fatal("limit must reset after the window")
	}
}
