import { usePreferences } from '../contexts/PreferencesContext';

export function EmptyState() {
  const { t } = usePreferences();

  return (
    <section className="card empty-state" aria-labelledby="empty-state-heading">
      <div className="empty-state__header">
        <svg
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
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
        <h2 id="empty-state-heading" className="empty-state__title">
          {t.emptyTitle}
        </h2>
      </div>
      <p className="empty-state__desc">{t.emptyDesc}</p>
      <ul className="empty-state__list">
        {t.emptyBullets.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
