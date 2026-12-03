import { useEffect, useState } from 'react';
import { useWorkspace } from './core/store';
import { TopBar } from './components/TopBar';
import { Workspace } from './components/Workspace';
import { TimelineBar } from './components/TimelineBar';
import { LogDrawer } from './components/LogDrawer';
export default function App() {
  const theme = useWorkspace((s) => s.theme);
  const error = useWorkspace((s) => s.error);
  const clearError = useWorkspace((s) => s.clearError);
  const [logsOpen, setLogsOpen] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  return (
    <div className="app">
      <TopBar onLogs={() => setLogsOpen((v) => !v)} logsOpen={logsOpen} />
      {error && (
        <div role="alert" className="error global-error">
          {error}
          <button onClick={clearError}>关闭</button>
        </div>
      )}
      <div className="body">
        <Workspace />
        {logsOpen && <LogDrawer onClose={() => setLogsOpen(false)} />}
      </div>
      <TimelineBar />
    </div>
  );
}
