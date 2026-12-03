package httpapi

import (
	"bytes"
	"context"
	"net/http"
	"testing"

	"phishing-detector/backend/internal/analysis"
)

type blocking struct{ started, release chan struct{} }

func (b blocking) Analyze(context.Context, string) (analysis.Result, error) {
	b.started <- struct{}{}
	<-b.release
	return analysis.Result{Verdict: analysis.NoSignsFound}, nil
}

func TestConcurrencyLimit(t *testing.T) {
	cfg := testConfig()
	cfg.MaxConcurrent = 1
	model := blocking{started: make(chan struct{}), release: make(chan struct{})}
	h := newTestHandler(model, cfg, &bytes.Buffer{})

	first := make(chan int)
	go func() { first <- send(h, "POST", "application/json", `{"email":"a"}`).Code }()
	<-model.started

	if code := send(h, "POST", "application/json", `{"email":"b"}`).Code; code != http.StatusServiceUnavailable {
		t.Errorf("second request: status = %d, want 503", code)
	}
	close(model.release)
	if code := <-first; code != http.StatusOK {
		t.Errorf("first request: status = %d, want 200", code)
	}
}
