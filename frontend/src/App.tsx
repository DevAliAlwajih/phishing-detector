import { PreferencesProvider } from './contexts/PreferencesContext';
import { MainLayout } from './layouts/MainLayout';
import { AnalyzerPage } from './pages/AnalyzerPage';

export function App() {
  return (
    <PreferencesProvider>
      <MainLayout>
        <AnalyzerPage />
      </MainLayout>
    </PreferencesProvider>
  );
}

export default App;
