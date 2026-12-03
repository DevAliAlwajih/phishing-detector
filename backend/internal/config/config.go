// Package config holds the server settings.
package config

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Addr               string
	MaxBodyBytes       int64
	MaxEmailBytes      int
	RatePerMinute      int
	MaxConcurrent      int
	AnalyzeTimeout     time.Duration
	Analyzer           string
	GroqAPIKey         string
	GroqModel          string
	GroqEndpoint       string
	OpenRouterAPIKey   string
	OpenRouterModel    string
	OpenRouterEndpoint string
}

// Load returns the defaults, overridden by .env (for unset variables) and environment variables.
func Load() (Config, error) {
	return loadWithDotEnv(".env")
}

func loadWithDotEnv(dotEnvPath string) (Config, error) {
	if err := loadDotEnv(dotEnvPath); err != nil {
		return Config{}, err
	}
	cfg := Config{
		Addr:               "127.0.0.1:8080", // local only unless set explicitly
		MaxBodyBytes:       64 * 1024,
		MaxEmailBytes:      20 * 1024,
		RatePerMinute:      5,
		MaxConcurrent:      10,
		AnalyzeTimeout:     15 * time.Second,
		Analyzer:           "groq",
		GroqModel:          "openai/gpt-oss-120b",
		GroqEndpoint:       "https://api.groq.com/openai/v1/chat/completions",
		OpenRouterModel:    "google/gemma-4-26b-a4b-it:free",
		OpenRouterEndpoint: "https://openrouter.ai/api/v1/chat/completions",
	}
	if v := os.Getenv("ADDR"); v != "" {
		cfg.Addr = v
	}
	if v := os.Getenv("RATE_PER_MINUTE"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 {
			return Config{}, fmt.Errorf("RATE_PER_MINUTE must be a positive number, got %q", v)
		}
		cfg.RatePerMinute = n
	}
	if v := os.Getenv("ANALYZER"); v != "" {
		cfg.Analyzer = v
	}
	if v := os.Getenv("GROQ_MODEL"); v != "" {
		cfg.GroqModel = v
	}
	if v := os.Getenv("GROQ_ENDPOINT"); v != "" {
		cfg.GroqEndpoint = v
	}
	if v := os.Getenv("OPENROUTER_MODEL"); v != "" {
		cfg.OpenRouterModel = v
	}

	cfg.GroqAPIKey = os.Getenv("GROQ_API_KEY")
	cfg.OpenRouterAPIKey = os.Getenv("OPENROUTER_API_KEY")

	switch cfg.Analyzer {
	case "mock":
	case "groq":
		if cfg.GroqAPIKey == "" {
			return Config{}, errors.New("GROQ_API_KEY is required when ANALYZER is groq")
		}
	case "openrouter":
		if cfg.OpenRouterAPIKey == "" {
			return Config{}, errors.New("OPENROUTER_API_KEY is required when ANALYZER is openrouter")
		}
	default:
		return Config{}, fmt.Errorf("unsupported ANALYZER %q: must be mock, groq, or openrouter", cfg.Analyzer)
	}
	return cfg, nil
}

func loadDotEnv(path string) error {
	f, err := os.Open(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return fmt.Errorf("failed to open %s", path)
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimPrefix(line, "export ")
		key, val, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		if key == "" {
			continue
		}
		val = strings.TrimSpace(val)
		if len(val) >= 2 && ((val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'')) {
			val = val[1 : len(val)-1]
		}
		if _, exists := os.LookupEnv(key); !exists {
			_ = os.Setenv(key, val)
		}
	}
	if err := scanner.Err(); err != nil {
		return fmt.Errorf("failed to read %s", path)
	}
	return nil
}
