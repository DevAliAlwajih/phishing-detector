import type { FormEvent } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import { MAX_EMAIL_BYTES, getEmailValidationIssue, getUtf8ByteLength } from '../utils/validation';

interface EmailFormProps {
  email: string;
  isLoading: boolean;
  onEmailChange: (value: string) => void;
  onSubmit: (email: string) => void;
  onClear: () => void;
}

export function EmailForm({
  email,
  isLoading,
  onEmailChange,
  onSubmit,
  onClear,
}: EmailFormProps) {
  const { t } = usePreferences();
  const byteCount = getUtf8ByteLength(email);
  const isOverLimit = byteCount > MAX_EMAIL_BYTES;
  const usagePercent = Math.min(100, Math.round((byteCount / MAX_EMAIL_BYTES) * 100));
  const issue = email.length > 0 ? getEmailValidationIssue(email) : null;
  const validationError =
    issue === 'empty'
      ? t.validationEmpty
      : issue === 'too_large'
        ? t.validationTooLarge(MAX_EMAIL_BYTES.toLocaleString())
        : null;
  const canSubmit = !isLoading && email.trim().length > 0 && !isOverLimit;

  const fillClass = isOverLimit
    ? 'byte-meter__fill byte-meter__fill--over'
    : usagePercent >= 80
      ? 'byte-meter__fill byte-meter__fill--warn'
      : 'byte-meter__fill';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(email);
  };

  return (
    <section className="card">
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-header">
          <label id="email-form-label" htmlFor="email-input" className="form-label">
            {t.formTitle}
          </label>
          <div className="sample-actions">
            <button
              type="button"
              className="btn-chip"
              onClick={() => onEmailChange(t.samplePhishingText)}
              disabled={isLoading}
            >
              {t.samplePhishingLabel}
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={() => onEmailChange(t.sampleSafeText)}
              disabled={isLoading}
            >
              {t.sampleSafeLabel}
            </button>
          </div>
        </div>

        <p id="email-form-hint" className="form-hint">
          {t.formHint}
        </p>

        <textarea
          id="email-input"
          name="email"
          className="email-textarea"
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          placeholder={t.formPlaceholder}
          aria-describedby="email-form-hint email-byte-counter"
          aria-invalid={Boolean(validationError)}
          disabled={isLoading}
        />

        <div className="byte-meter">
          <div
            className="byte-meter__track"
            role="progressbar"
            aria-label={t.byteProgressLabel}
            aria-valuemin={0}
            aria-valuemax={MAX_EMAIL_BYTES}
            aria-valuenow={Math.min(byteCount, MAX_EMAIL_BYTES)}
          >
            <div className={fillClass} style={{ width: `${usagePercent}%` }} />
          </div>

          <div
            id="email-byte-counter"
            className={`form-meta ${isOverLimit ? 'form-meta--over' : ''}`}
          >
            <span>{t.maxSizeLabel(MAX_EMAIL_BYTES.toLocaleString())}</span>
            <span>{t.bytesCounter(byteCount.toLocaleString(), MAX_EMAIL_BYTES.toLocaleString())}</span>
          </div>
        </div>

        {validationError && (
          <p className="form-validation" role="status">
            {validationError}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn--primary" disabled={!canSubmit}>
            {isLoading && <span className="spinner" aria-hidden="true" />}
            {isLoading ? t.analyzingButton : t.analyzeButton}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onClear}
            disabled={isLoading || (email.length === 0 && !validationError)}
          >
            {t.clearButton}
          </button>
        </div>
      </form>
    </section>
  );
}
