import { useState } from 'react';
import { EmailForm } from '../components/EmailForm';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { ResultCard } from '../components/ResultCard';
import { ResultSkeleton } from '../components/ResultSkeleton';
import { useEmailAnalysis } from '../hooks/useEmailAnalysis';

export function AnalyzerPage() {
  const [email, setEmail] = useState('');
  const { result, error, isLoading, analyze, clearError, reset } = useEmailAnalysis();

  const handleEmailChange = (value: string) => {
    setEmail(value);
    clearError();
  };

  const handleClear = () => {
    setEmail('');
    reset();
  };

  return (
    <div className="workspace-grid">
      <div className="workspace-grid__panel">
        <EmailForm
          email={email}
          isLoading={isLoading}
          onEmailChange={handleEmailChange}
          onSubmit={analyze}
          onClear={handleClear}
        />
      </div>

      <div className="workspace-grid__panel">
        {isLoading ? (
          <ResultSkeleton />
        ) : error ? (
          <ErrorBanner error={error} />
        ) : result ? (
          <ResultCard result={result} />
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
}
