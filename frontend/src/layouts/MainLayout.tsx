import type { ReactNode } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import type { ThemeMode } from '../i18n/translations';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { language, setLanguage, theme, setTheme, t } = usePreferences();

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: t.themeLight },
    { value: 'dark', label: t.themeDark },
    { value: 'system', label: t.themeSystem },
  ];

  return (
    <div className="layout">
      <header className="layout__header">
        <div className="layout__header-inner">
          <div className="layout__brand">
            <span className="layout__logo" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </span>
            <div>
              <h1 className="layout__title">{t.appTitle}</h1>
              <p className="layout__subtitle">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="header-controls">
            <span className="layout__trust-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              {t.trustBadge}
            </span>

            <div className="segmented-control" role="group" aria-label={t.languageGroupLabel}>
              <button
                type="button"
                className={`segmented-btn ${language === 'en' ? 'segmented-btn--active' : ''}`}
                aria-pressed={language === 'en'}
                onClick={() => setLanguage('en')}
              >
                {t.langEn}
              </button>
              <button
                type="button"
                className={`segmented-btn ${language === 'ar' ? 'segmented-btn--active' : ''}`}
                aria-pressed={language === 'ar'}
                onClick={() => setLanguage('ar')}
              >
                {t.langAr}
              </button>
            </div>

            <div className="segmented-control" role="group" aria-label={t.themeGroupLabel}>
              {themeOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`segmented-btn ${theme === option.value ? 'segmented-btn--active' : ''}`}
                  aria-pressed={theme === option.value}
                  onClick={() => setTheme(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="layout__main">{children}</main>

      <footer className="layout__footer">
        <div className="layout__footer-inner">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{t.footerNotice}</span>
        </div>
      </footer>
    </div>
  );
}
