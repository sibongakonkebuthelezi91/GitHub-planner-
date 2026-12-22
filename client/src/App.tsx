import { useEffect, useState } from 'react';
import type { NavKey } from './types';
import { AppShell } from './components/AppShell';
import { DashboardView } from './views/DashboardView';
import { SprintCalendarView } from './views/SprintCalendarView';
import { RepositoriesView } from './views/RepositoriesView';
import { RagView } from './views/RagView';
import { WebhooksView } from './views/WebhooksView';
import { SettingsView } from './views/SettingsView';

export function App() {
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [sprintRepoFilter, setSprintRepoFilter] = useState<string>('all');
  const [apiOnline, setApiOnline] = useState(false);

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch('/healthz');
        if (active) setApiOnline(res.ok);
      } catch {
        if (active) setApiOnline(false);
      }
    };
    void checkHealth();
    const timer = setInterval(() => void checkHealth(), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleOpenProjectSprints = (repositoryId: string) => {
    setSprintRepoFilter(repositoryId);
    setActiveNav('sprints');
  };

  const renderView = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardView />;
      case 'sprints':
        return (
          <SprintCalendarView
            initialRepositoryId={sprintRepoFilter}
            onRepositoryFilterChange={setSprintRepoFilter}
            onOpenRepositories={() => setActiveNav('repositories')}
          />
        );
      case 'repositories':
        return <RepositoriesView onOpenSprints={handleOpenProjectSprints} />;
      case 'rag':
        return <RagView />;
      case 'webhooks':
        return <WebhooksView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <AppShell activeNav={activeNav} onSelectNav={setActiveNav} apiOnline={apiOnline}>
      {renderView()}
    </AppShell>
  );
}

export default App;
