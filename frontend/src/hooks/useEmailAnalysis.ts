import { useCallback, useEffect, useRef, useState } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import { AnalyzeApiError, analyzeEmail } from '../services/analyzeApi';
import type { AnalysisErrorState, AnalyzeResponse } from '../types/analysis';
import { MAX_EMAIL_BYTES, getEmailValidationIssue } from '../utils/validation';

export type AnalysisStatus = 'idle' | 'loading' | 'success' | 'error';

export function useEmailAnalysis() {
  const { language, t } = usePreferences();
  const [status, setStatus] = useState<AnalysisStatus>('idle');
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<AnalysisErrorState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const analyze = useCallback(
    async (email: string) => {
      const issue = getEmailValidationIssue(email);
      if (issue) {
        setStatus('error');
        setResult(null);
        setError({
          message:
            issue === 'empty'
              ? t.validationEmpty
              : t.validationTooLarge(MAX_EMAIL_BYTES.toLocaleString()),
        });
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus('loading');
      setError(null);

      try {
        const response = await analyzeEmail(email, controller.signal, language);
        setResult(response);
        setStatus('success');
      } catch (err: unknown) {
        if (controller.signal.aborted) {
          return;
        }

        setResult(null);
        setStatus('error');

        if (err instanceof AnalyzeApiError) {
          setError({
            message: err.message,
            requestId: err.requestId,
            retryAfterSeconds: err.status === 429 ? err.retryAfterSeconds : undefined,
          });
          return;
        }

        setError({
          message: t.networkError,
        });
      }
    },
    [language, t],
  );

  const clearError = useCallback(() => {
    setError(null);
    setStatus((prev) => (prev === 'error' ? 'idle' : prev));
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setStatus('idle');
    setResult(null);
    setError(null);
  }, []);

  return {
    status,
    result,
    error,
    isLoading: status === 'loading',
    analyze,
    clearError,
    reset,
  };
}
