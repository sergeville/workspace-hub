import { useState, useEffect, useCallback } from 'react';

const API = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:3022';

const badge = {
  up:      { bg: '#052e16', color: '#4ade80', label: '✓ up' },
  down:    { bg: '#2d0a0a', color: '#f87171', label: '✗ down' },
  noports: { bg: '#1c1f26', color: '#6b7280', label: 'no ports' },
  unknown: { bg: '#1c1f26', color: '#6b7280', label: '—' },
};

function healthStatus(project, portHealth) {
  if (!project.ports?.length) return 'noports';
  const up = project.ports.every(p => portHealth[p] === true);
  const some = project.ports.some(p => portHealth[p] === true);
  if (up) return 'up';
  if (some) return 'partial';
  return 'down';
}

function StatusBadge({ status }) {
  const s = badge[status] || badge.unknown;
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: '2px 8px',
      borderRadius: 4, background: s.bg, color: s.color,
    }}>
      {s.label}
    </span>
  );
}

function TypeChip({ type }) {
  const colors = {
    docker:       { bg: '#0d2137', color: '#60a5fa' },
    'local-python': { bg: '#0f2a0f', color: '#4ade80' },
    'local-node': { bg: '#1a1a0f', color: '#facc15' },
    local:        { bg: '#1a100f', color: '#fb923c' },
  };
  const c = colors[type] || { bg: '#1c1f26', color: '#9ca3af' };
  return (
    <span style={{
      fontSize: 11, padding: '1px 7px', borderRadius: 4,
      background: c.bg, color: c.color,
    }}>
      {type || 'unknown'}
    </span>
  );
}

export default function Startup() {
  const [profiles, setProfiles]     = useState([]);
  const [projects, setProjects]     = useState([]);
  const [portHealth, setPortHealth] = useState({});
  const [activeProfile, setActiveProfile] = useState(null);
  const [launching, setLaunching]   = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [error, setError]           = useState(null);

  // Load profiles and projects once
  useEffect(() => {
    Promise.all([
      fetch(`${API}/api/launch/profiles`).then(r => r.json()),
      fetch(`${API}/api/projects`).then(r => r.json()),
    ]).then(([profs, projs]) => {
      setProfiles(profs);
      setProjects(projs);
      if (profs.length) setActiveProfile(profs[0].id);
    }).catch(() => setError('Failed to load profiles'));
  }, []);

  // Poll port health every 3s
  const refreshHealth = useCallback(() => {
    fetch(`${API}/api/health/all`)
      .then(r => r.json())
      .then(data => {
        const map = {};
        data.forEach(item => {
          Object.assign(map, item.portHealth || {});
        });
        setPortHealth(map);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshHealth();
    const t = setInterval(refreshHealth, 3000);
    return () => clearInterval(t);
  }, [refreshHealth]);

  const profile = profiles.find(p => p.id === activeProfile);
  const profileProjects = profile
    ? profile.sequence.map(id => projects.find(p => p.id === id)).filter(Boolean)
    : [];

  async function launchProfile() {
    if (!activeProfile || launching) return;
    setLaunching(true);
    setLastResult(null);
    try {
      const res = await fetch(`${API}/api/launch/${activeProfile}`, { method: 'POST' });
      const data = await res.json();
      setLastResult(data);
    } catch (err) {
      setLastResult({ ok: false, error: err.message });
    } finally {
      setLaunching(false);
    }
  }

  async function toggleService(project) {
    const status = healthStatus(project, portHealth);
    const action = status === 'up' ? 'stop' : 'start';
    await fetch(`${API}/api/actions/${project.id}/${action}`, { method: 'POST' });
    setTimeout(refreshHealth, 800);
  }

  if (error) return (
    <div style={{ color: '#f87171', padding: 24 }}>{error}</div>
  );

  return (
    <div style={{ maxWidth: 860 }}>
      {/* Profile picker */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {profiles.map(p => (
          <button
            key={p.id}
            onClick={() => setActiveProfile(p.id)}
            style={{
              padding: '8px 16px', borderRadius: 6, fontSize: 13, fontWeight: 500,
              border: activeProfile === p.id ? '1px solid #818cf8' : '1px solid #374151',
              background: activeProfile === p.id ? '#1e1e3f' : 'transparent',
              color: activeProfile === p.id ? '#a5b4fc' : '#9ca3af',
              cursor: 'pointer',
            }}
          >
            {p.title}
          </button>
        ))}
      </div>

      {/* Selected profile info */}
      {profile && (
        <>
          <div style={{ marginBottom: 16, color: '#6b7280', fontSize: 13 }}>
            {profile.description}
          </div>

          {/* Service table */}
          <div style={{
            background: '#111318', border: '1px solid #1f2937',
            borderRadius: 8, overflow: 'hidden', marginBottom: 16,
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1f2937' }}>
                  {['Service', 'Type', 'Ports', 'Health', ''].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '10px 16px',
                      color: '#6b7280', fontWeight: 500, fontSize: 11,
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profileProjects.map((project, i) => {
                  const status = healthStatus(project, portHealth);
                  const isUp = status === 'up';
                  return (
                    <tr key={project.id} style={{
                      borderBottom: i < profileProjects.length - 1 ? '1px solid #1a1f2a' : 'none',
                    }}>
                      <td style={{ padding: '12px 16px', color: '#e5e7eb', fontWeight: 500 }}>
                        <span style={{
                          display: 'inline-block', width: 7, height: 7,
                          borderRadius: '50%', marginRight: 8,
                          background: isUp ? '#22c55e' : '#374151',
                        }} />
                        {project.title}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <TypeChip type={project.serviceType} />
                      </td>
                      <td style={{ padding: '12px 16px', color: '#6b7280', fontSize: 12 }}>
                        {project.ports?.map(p => (
                          <span key={p} style={{
                            marginRight: 4, padding: '1px 6px',
                            background: '#1c1f26', borderRadius: 3,
                            color: portHealth[p] ? '#818cf8' : '#4b5563',
                          }}>:{p}</span>
                        ))}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <StatusBadge status={status} />
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        {project.serviceType !== 'docker' && project.start && (
                          <button
                            onClick={() => toggleService(project)}
                            style={{
                              fontSize: 11, padding: '4px 10px', borderRadius: 4,
                              border: `1px solid ${isUp ? '#374151' : '#374151'}`,
                              background: isUp ? '#2d0a0a' : '#0f2a0f',
                              color: isUp ? '#f87171' : '#4ade80',
                              cursor: 'pointer',
                            }}
                          >
                            {isUp ? 'Stop' : 'Start'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Launch button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button
              onClick={launchProfile}
              disabled={launching}
              style={{
                padding: '10px 24px', borderRadius: 6, fontSize: 13, fontWeight: 600,
                border: 'none', background: launching ? '#374151' : '#4f46e5',
                color: launching ? '#9ca3af' : '#fff', cursor: launching ? 'default' : 'pointer',
              }}
            >
              {launching ? 'Launching…' : `Launch ${profile.title}`}
            </button>

            {lastResult && (
              <span style={{ fontSize: 12, color: lastResult.ok ? '#4ade80' : '#f87171' }}>
                {lastResult.ok
                  ? `Started ${lastResult.results?.filter(r => r.ok).length ?? 0} service(s)`
                  : lastResult.error || 'Launch failed'}
              </span>
            )}
          </div>
        </>
      )}

      {profileProjects.length === 0 && profile && (
        <div style={{ color: '#6b7280', fontSize: 13, marginTop: 16 }}>
          No services found for this profile in the registry.
        </div>
      )}
    </div>
  );
}
