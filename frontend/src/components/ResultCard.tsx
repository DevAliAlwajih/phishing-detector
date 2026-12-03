import type { ReactNode } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import { translateBackendAdvice, translateBackendReason } from '../i18n/backendTranslations';
import type { AnalyzeResponse, Verdict } from '../types/analysis';
import { defangText } from '../utils/validation';

interface ResultCardProps {
  result: AnalyzeResponse;
}

const DEFANGED_URL_PATTERN = /(hxxps?:\/\/[^\s]+)/gi;

function renderHighlightedReason(reason: string): ReactNode[] {
  const defanged = defangText(reason);
  const parts = defanged.split(DEFANGED_URL_PATTERN);

  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <code key={idx} className="defanged-url">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict === 'phishing') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }
  if (verdict === 'suspicious') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

export function ResultCard({ result }: ResultCardProps) {
  const { language, t } = usePreferences();
  const verdictLabel = t.verdicts[result.verdict];
  const displayAdvice = translateBackendAdvice(result.advice, language);

  return (
    <section
      className={`card result-card result-card--${result.verdict}`}
      aria-labelledby="analysis-result-heading"
      aria-live="polite"
    >
      <div className="result-card__header">
        <div className="result-card__title-group">
          <span className={`result-card__icon result-card__icon--${result.verdict}`}>
            <VerdictIcon verdict={result.verdict} />
          </span>
          <h2 id="analysis-result-heading" className="result-card__title">
            {t.resultTitle}
          </h2>
        </div>
        <div className="result-card__badges">
          {result.partial && <span className="partial-badge">{t.partialBadge}</span>}
          <span className={`verdict-badge verdict-badge--${result.verdict}`}>
            {verdictLabel}
          </span>
        </div>
      </div>

      {result.partial && (
        <div className="alert alert--warning result-card__partial" role="status">
          <svg
            className="alert__icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div className="alert__body">
            <strong>{t.partialNoticeTitle}</strong> {t.partialNoticeBody}
          </div>
        </div>
      )}

      <div className="result-card__advice">{displayAdvice}</div>

      <h3 className="result-card__subheading">{t.indicatorsHeading}</h3>
      {result.reasons.length > 0 ? (
        <ol className="reason-list">
          {result.reasons.map((reason, index) => (
            <li key={`${index}-${reason}`} className="reason-card">
              <span className="reason-card__index" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <p className="reason-card__text">
                {renderHighlightedReason(translateBackendReason(reason, language))}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="result-card__empty">{t.noIndicators}</p>
      )}
    </section>
  );
}
