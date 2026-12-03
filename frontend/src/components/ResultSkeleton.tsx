import { usePreferences } from '../contexts/PreferencesContext';

export function ResultSkeleton() {
  const { t } = usePreferences();

  return (
    <section className="card" role="status" aria-live="polite" aria-label={t.loadingAriaLabel}>
      <div className="skeleton-card__status">{t.loadingStatus}</div>
      <div className="skeleton-line skeleton-line--title" />
      <div className="skeleton-line skeleton-line--box" />
      <div className="skeleton-line" />
      <div className="skeleton-line skeleton-line--short" />
    </section>
  );
}
