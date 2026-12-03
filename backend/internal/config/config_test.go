package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoad(t *testing.T) {
	clearEnv := func(t *testing.T) {
		t.Helper()
		for _, k := range []string{
			"ADDR",
			"RATE_PER_MINUTE",
			"ANALYZER",
			"GROQ_API_KEY",
			"GROQ_MODEL",
			"GROQ_ENDPOINT",
			"OPENROUTER_API_KEY",
			"OPENROUTER_MODEL",
		} {
			t.Setenv(k, "")
		}
	}

	t.Run("default analyzer is groq and requires GROQ_API_KEY", func(t *testing.T) {
		clearEnv(t)
		if _, err := Load(); err == nil {
			t.Fatal("expected error when GROQ_API_KEY is missing")
		}
	})

	t.Run("groq defaults and overrides", func(t *testing.T) {
		clearEnv(t)
		t.Setenv("GROQ_API_KEY", "gsk_test")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.Analyzer != "groq" {
			t.Fatalf("Analyzer = %q, want groq", cfg.Analyzer)
		}
		if cfg.GroqModel != "openai/gpt-oss-120b" {
			t.Fatalf("GroqModel = %q, want openai/gpt-oss-120b", cfg.GroqModel)
		}
		if cfg.GroqEndpoint != "https://api.groq.com/openai/v1/chat/completions" {
			t.Fatalf("GroqEndpoint = %q", cfg.GroqEndpoint)
		}

		t.Setenv("GROQ_MODEL", "llama-3.3-70b-versatile")
		t.Setenv("GROQ_ENDPOINT", "https://example.test/v1/chat/completions")
		cfg, err = Load()
		if err != nil {
			t.Fatalf("unexpected error with overrides: %v", err)
		}
		if cfg.GroqModel != "llama-3.3-70b-versatile" || cfg.GroqEndpoint != "https://example.test/v1/chat/completions" {
			t.Fatalf("overrides not applied: %+v", cfg)
		}
	})

	t.Run("mock requires no keys", func(t *testing.T) {
		clearEnv(t)
		t.Setenv("ANALYZER", "mock")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.Analyzer != "mock" {
			t.Fatalf("Analyzer = %q, want mock", cfg.Analyzer)
		}
	})

	t.Run("openrouter requires OPENROUTER_API_KEY", func(t *testing.T) {
		clearEnv(t)
		t.Setenv("ANALYZER", "openrouter")
		if _, err := Load(); err == nil {
			t.Fatal("expected error when OPENROUTER_API_KEY is missing")
		}
		t.Setenv("OPENROUTER_API_KEY", "sk-or-test")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.Analyzer != "openrouter" {
			t.Fatalf("Analyzer = %q, want openrouter", cfg.Analyzer)
		}
	})

	t.Run("unsupported analyzer rejected", func(t *testing.T) {
		clearEnv(t)
		t.Setenv("ANALYZER", "unknown-provider")
		if _, err := Load(); err == nil {
			t.Fatal("expected error for unsupported ANALYZER")
		}
	})

	t.Run("invalid rate limit rejected", func(t *testing.T) {
		clearEnv(t)
		t.Setenv("ANALYZER", "mock")
		t.Setenv("RATE_PER_MINUTE", "0")
		if _, err := Load(); err == nil {
			t.Fatal("expected error for RATE_PER_MINUTE=0")
		}
	})

	t.Run("loads dotenv automatically and preserves existing env vars", func(t *testing.T) {
		envFile := filepath.Join(t.TempDir(), ".env")
		content := "# comment\nGROQ_API_KEY=\"from_dotenv_key\"\nGROQ_MODEL='from_dotenv_model'\n"
		if err := os.WriteFile(envFile, []byte(content), 0o600); err != nil {
			t.Fatalf("write temp .env: %v", err)
		}

		// Ensure target keys are unset so loadDotEnv populates them, then clean up after.
		origKey, hadKey := os.LookupEnv("GROQ_API_KEY")
		origModel, hadModel := os.LookupEnv("GROQ_MODEL")
		origAnalyzer, hadAnalyzer := os.LookupEnv("ANALYZER")
		_ = os.Unsetenv("GROQ_API_KEY")
		_ = os.Unsetenv("GROQ_MODEL")
		_ = os.Setenv("ANALYZER", "groq")
		t.Cleanup(func() {
			if hadKey {
				_ = os.Setenv("GROQ_API_KEY", origKey)
			} else {
				_ = os.Unsetenv("GROQ_API_KEY")
			}
			if hadModel {
				_ = os.Setenv("GROQ_MODEL", origModel)
			} else {
				_ = os.Unsetenv("GROQ_MODEL")
			}
			if hadAnalyzer {
				_ = os.Setenv("ANALYZER", origAnalyzer)
			} else {
				_ = os.Unsetenv("ANALYZER")
			}
		})

		cfg, err := loadWithDotEnv(envFile)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.GroqAPIKey != "from_dotenv_key" {
			t.Fatalf("GroqAPIKey = %q, want from_dotenv_key", cfg.GroqAPIKey)
		}
		if cfg.GroqModel != "from_dotenv_model" {
			t.Fatalf("GroqModel = %q, want from_dotenv_model", cfg.GroqModel)
		}

		// Existing env var must NOT be overwritten by .env
		_ = os.Setenv("GROQ_API_KEY", "existing_env_key")
		cfg, err = loadWithDotEnv(envFile)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.GroqAPIKey != "existing_env_key" {
			t.Fatalf("GroqAPIKey = %q, want existing_env_key (dotenv overwrote existing env)", cfg.GroqAPIKey)
		}
	})
}
