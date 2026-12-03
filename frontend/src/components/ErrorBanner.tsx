import { usePreferences } from '../contexts/PreferencesContext';
import { translateBackendError } from '../i18n/backendTranslations';
import type { AnalysisErrorState } from '../types/analysis';

interface ErrorBannerProps {
  error: AnalysisErrorState;
}

export function ErrorBanner({ error }: ErrorBannerProps) {
  const { language, t } = usePreferences();
  const translatedMessage = translateBackendError(error.message, language);
  const retrySuffix = error.retryAfterSeconds ? t.retryAfterSuffix(error.retryAfterSeconds) : '';

  return (
    <section className="alert alert--error" role="alert" aria-live="assertive">
      <svg
        className="alert__icon"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
      <div className="alert__body">
        <strong>{t.errorPrefix}</strong> {translatedMessage}
        {retrySuffix}
        {error.requestId && <div className="alert__chip">{t.requestIdLabel(error.requestId)}</div>}
      </div>
    </section>
  );
}
