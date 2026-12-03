# Backend System Report

## 1. Files
- `backend/go.mod`: Go module definition (`phishing-detector/backend`, Go stdlib only).
- `backend/cmd/server/main.go`: Entrypoint; loads config, wires analyzer (`mock` or `openrouter`), runs HTTP server with graceful shutdown.
- `backend/internal/config/config.go`: Loads env config (`ADDR`, `RATE_PER_MINUTE`, `ANALYZER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`).
- `backend/internal/analysis/types.go`: Defines `Verdict`, `Result`, and `Analyzer` interface.
- `backend/internal/analysis/service.go`: Runs local rules then model, logs model errors, and delegates to `Combine`.
- `backend/internal/analysis/service_test.go`: Unit tests for `Service.Analyze` (`TestService`).
- `backend/internal/analysis/combine.go`: Merges rules and model verdicts; handles partial results and `ErrUnavailable`.
- `backend/internal/analysis/combine_test.go`: Unit tests for `Combine` (`TestCombine`, `TestCombineDoesNotShareReasons`).
- `backend/internal/heuristics/heuristics.go`: Text-only link checks for IP-based URLs and `@` userinfo.
- `backend/internal/heuristics/heuristics_test.go`: Unit tests for heuristics (`TestAnalyze`).
- `backend/internal/httpapi/handler.go`: `POST /api/analyze` handler, JSON decoding, validation, concurrency slots, response writing.
- `backend/internal/httpapi/ratelimit.go`: Fixed-window per-IP request limiter.
- `backend/internal/httpapi/handler_test.go`: Endpoint, logging, and rate-limiter tests.
- `backend/internal/httpapi/busy_test.go`: Concurrency slot saturation test (`TestConcurrencyLimit`).
- `backend/internal/llm/mock.go`: Deterministic mock analyzer returning `NoSignsFound`.
- `backend/internal/llm/openrouter.go`: OpenRouter chat-completions client implementing `analysis.Analyzer`.
- `backend/internal/llm/openrouter_test.go`: `httptest`-based unit tests for `OpenRouter.Analyze`.

## 2. Request Flow (`POST /api/analyze`)
1. `httpapi/handler.go:NewHandler` routes `POST /api/analyze` to `httpapi/handler.go:analyze`.
2. `analyze` checks `limiter.allow(clientIP(r))`, `Content-Type` (`application/json`), decodes body via `httpapi/handler.go:decode` with `http.MaxBytesReader`, validates non-empty email and `MaxEmailBytes`, and acquires a concurrency slot.
3. `analyze` creates `context.WithTimeout` (`AnalyzeTimeout`) and calls `analysis/service.go:Service.Analyze`.
4. `Service.Analyze` runs `heuristics/heuristics.go:Analyzer.Analyze`, then `llm/openrouter.go:OpenRouter.Analyze` (or `llm/mock.go:Mock.Analyze`), then `analysis/combine.go:Combine`.
5. `httpapi/handler.go:describe` maps `Verdict` to string + advice, and `httpapi/handler.go:writeJSON` writes the JSON response.

## 3. Model Request (`internal/llm/openrouter.go`)
- Fields: `model`, `messages` (`system` + `user`), `max_tokens: 1000`, `response_format` (`type: "json_schema"`, `json_schema.name: "phishing_analysis"`, `strict: true`, `verdict` enum, `reasons` array `maxItems: 5`, item `maxLength: 200`, `additionalProperties: false`), `provider: {"data_collection": "deny"}`.
- Timeout: caller `ctx` from `httpapi/handler.go:118` (`AnalyzeTimeout`, default `15s` in `config.go:28`).
- Prompt separation: instructions live in `system` (`openrouter.go:24-31`); untrusted email is placed in `user` between random `EMAIL_<32-hex>` delimiters generated via `crypto/rand` (`openrouter.go:114-122,213-219`).

## 4. Response Validation Rejection Rules
- `openrouter.go:182-184`: HTTP status != 200.
- `openrouter.go:186-192`: read error or body > 64KB (`64 * 1024`).
- `openrouter.go:195-200`: invalid outer JSON or `len(Choices) == 0`.
- `openrouter.go:203-208`: `FinishReason != "stop"` or `Message.Content == nil`.
- `openrouter.go:222-231`: invalid inner JSON, unknown fields (`DisallowUnknownFields`), or trailing data (`!= io.EOF`).
- `openrouter.go:233-236,255-266`: `verdict` not in `phishing | suspicious | no_signs_found`.
- `openrouter.go:237-247`: `reasons == nil`, `len(reasons) > 5`, or any reason > 200 runes.
- `combine.go:22-24,42-44`: `model.Verdict` outside `[NoSignsFound, Phishing]`.

## 5. Security Controls
- Rate limit: `httpapi/handler.go:76-80,176-182`, `httpapi/ratelimit.go:23-36` (fixed-window per `RemoteAddr` host; ignores `X-Forwarded-For`; default 5/min).
- Size limits: `httpapi/handler.go:89,105-108` (`MaxBodyBytes` 64KB, `MaxEmailBytes` 20KB); `openrouter.go:186-192` (64KB response); `cmd/server/main.go:44` (`MaxHeaderBytes` 16KB).
- Logging: `httpapi/handler.go:65-68,124,131` (metadata only, never email); `analysis/service.go:24-26` (`slog.Warn` on model error); `cmd/server/main.go:42-43` (logs model name, never `OPENROUTER_API_KEY`).
- Errors: `httpapi/handler.go:125,132` (generic 503 to client); `openrouter.go:173-265` (static or HTTP-status-only errors; never email, key, or response body).
- Redirects: `openrouter.go:46-48` (`CheckRedirect` returns error; no redirects, no retries).

## 6. Tests & Verification Output
- Tests: `TestCombine`, `TestCombineDoesNotShareReasons`, `TestService`, `TestAnalyze`, `TestConcurrencyLimit`, `TestAnalyzeEndpoint`, `TestEmailIsNotLogged`, `TestRateLimit`, `TestLimiterResetsAfterWindow`, `TestOpenRouterAnalyze`.
- `gofmt -l .`:
```text
cmd\server\main.go
internal\analysis\types.go
```
- `go vet ./...`: passed (no output).
- `go test -count=1 -cover ./...`:
```text
	phishing-detector/backend/cmd/server		coverage: 0.0% of statements
ok  	phishing-detector/backend/internal/analysis	8.451s	coverage: 94.4% of statements
	phishing-detector/backend/internal/config		coverage: 0.0% of statements
ok  	phishing-detector/backend/internal/heuristics	8.009s	coverage: 94.1% of statements
ok  	phishing-detector/backend/internal/httpapi	3.465s	coverage: 91.2% of statements
ok  	phishing-detector/backend/internal/llm	3.203s	coverage: 75.6% of statements
go: unlinkat C:\Windows\TEMP\go-build549904094\b236\analysis.test.exe: The process cannot access the file because it is being used by another process.
```

## 7. Latest Change (404/429 Issue)
- `internal/llm/openrouter.go`: removed `require_parameters` from `openRouterProvider`; kept `data_collection: "deny"` and `response_format`.
- `internal/llm/openrouter_test.go`: asserted `data_collection == "deny"` and absence of `require_parameters` in serialized JSON.
- `internal/analysis/service.go`: added `slog.Warn("model failed", "error", modelErr)`.

## 8. Gaps, Risks, and Unverified Items
- Live OpenRouter API behavior (including 404/429 root cause and `google/gemma-4-26b-a4b-it:free` schema compliance): **unverified** (no real API calls made).
- `cmd/server` and `internal/config` have 0.0% test coverage (`[no test files]`).
- `gofmt -l .` flags `cmd\server\main.go` and `internal\analysis\types.go`.
- `service.go:25` uses default `slog.Warn` instead of the JSON logger configured in `main.go`.
- `openrouter.go` has no `http.Client.Timeout` fallback if called with a non-timeout context.
- `go test` exited with code 1 during Windows temp-file cleanup (`analysis.test.exe` locked) despite all test packages reporting `ok`.
