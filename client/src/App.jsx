import { useState, useEffect } from 'react';

const API = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:3022';
import Overview from './pages/Overview';
import Projects from './pages/Projects';
import Services from './pages/Services';
import Startup from './pages/Startup';
import Observability from './pages/Observability';
import Ideas from './pages/Ideas';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'projects', label: 'Projects' },
  { id: 'services', label: 'Services' },
  { id: 'startup', label: 'Startup' },
  { id: 'observability', label: 'Observability' },
  { id: 'ideas', label: 'Ideas' },
];

export default function App() {
  const [tab, setTab]       = useState('overview');
  const [sprint, setSprint] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/archon/state`)
      .then(r => r.json())
      .then(s => setSprint(s?.bmadGate?.sprint?.sprint || null))
      .catch(() => {});
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#0a0b0f', color: '#e5e7eb', fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid #1f2937', padding: '14px 24px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ color: '#818cf8', fontWeight: 700, fontSize: 18 }}>⬡</span>
        <span style={{ fontWeight: 600, fontSize: 16, color: '#fff', letterSpacing: '-0.3px' }}>Workspace Hub</span>
        {sprint && <span style={{ marginLeft: 'auto', color: '#6b7280', fontSize: 13 }}>{sprint}</span>}
      </header>

      {/* Tabs */}
      <nav style={{ borderBottom: '1px solid #1f2937', padding: '0 24px', display: 'flex', gap: 4 }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '12px 16px',
              fontSize: 13,
              fontWeight: 500,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: tab === t.id ? '#fff' : '#9ca3af',
              borderBottom: tab === t.id ? '2px solid #818cf8' : '2px solid transparent',
              transition: 'color 0.15s',
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Page content */}
      <main style={{ flex: 1, overflow: 'auto', padding: 24 }}>
        {tab === 'overview'      && <Overview />}
        {tab === 'projects'      && <Projects />}
        {tab === 'services'      && <Services />}
        {tab === 'startup'       && <Startup />}
        {tab === 'observability' && <Observability />}
        {tab === 'ideas'         && <Ideas />}
      </main>
    </div>
  );
}
