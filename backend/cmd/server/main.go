// Command server starts the phishing detector API.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"time"

	"phishing-detector/backend/internal/analysis"
	"phishing-detector/backend/internal/config"
	"phishing-detector/backend/internal/heuristics"
	"phishing-detector/backend/internal/httpapi"
	"phishing-detector/backend/internal/llm"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)
	if err := run(logger); err != nil {
		logger.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	// Dependencies are wired by hand.
	var aiAnalyzer analysis.Analyzer
	switch cfg.Analyzer {
	case "mock":
		aiAnalyzer = llm.NewMock()
		logger.Warn("using the mock analyzer: no real AI analysis")
	case "groq":
		if cfg.GroqAPIKey == "" {
			return errors.New("GROQ_API_KEY is required when ANALYZER is groq")
		}
		aiAnalyzer = llm.NewGroq(cfg.GroqAPIKey, cfg.GroqModel, cfg.GroqEndpoint)
		logger.Info("using analyzer", "provider", "groq", "model", cfg.GroqModel)
	case "openrouter":
		if cfg.OpenRouterAPIKey == "" {
			return errors.New("OPENROUTER_API_KEY is required when ANALYZER is openrouter")
		}
		aiAnalyzer = llm.NewOpenRouter(cfg.OpenRouterAPIKey, cfg.OpenRouterModel, cfg.OpenRouterEndpoint)
		logger.Info("using analyzer", "provider", "openrouter", "model", cfg.OpenRouterModel)
	default:
		return fmt.Errorf("unsupported analyzer %q", cfg.Analyzer)
	}
	service := analysis.NewService(heuristics.Analyzer{}, aiAnalyzer)

	server := &http.Server{
		Addr:              cfg.Addr,
		Handler:           httpapi.NewHandler(service, cfg, logger),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      cfg.AnalyzeTimeout + 15*time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 * 1024,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	serveErr := make(chan error, 1)
	go func() { serveErr <- server.ListenAndServe() }()
	logger.Info("listening", "addr", cfg.Addr)

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}

	// Let running requests finish before exiting.
	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.AnalyzeTimeout+5*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
