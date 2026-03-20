import { useState, useEffect, useCallback } from 'react';

const API = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:3022';
const STALE_THRESHOLD_MS = 2 * 60 * 60 * 1000; // 2 hours

function relativeTime(isoString) {
  if (!isoString) return null;
  const diff = Date.now() - new Date(isoString).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function isStale(isoString) {
  if (!isoString) return true;
  return Date.now() - new Date(isoString).getTime() > STALE_THRESHOLD_MS;
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{
        fontSize: 11, fontWeight: 600, color: '#6b7280',
        textTransform: 'uppercase', letterSpacing: '0.08em',
        marginBottom: 12,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

export default function Observability() {
  const [archonState, setArchonState] = useState(null);
  const [portHealth, setPortHealth]   = useState([]);
  const [error, setError]             = useState(null);

  const refresh = useCallback(() => {
    Promise.all([
      fetch(`${API}/api/archon/state`).then(r => r.json()),
      fetch(`${API}/api/health/all`).then(r => r.json()),
    ]).then(([state, health]) => {
      setArchonState(state);
      setPortHealth(health);
      setError(null);
    }).catch(() => setError('Failed to fetch observability data'));
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10000);
    return () => clearInterval(t);
  }, [refresh]);

  const heartbeats = archonState?.workflowKeys || [];
  const unhealthy  = portHealth.filter(p => p.healthy === false);
  const healthy    = portHealth.filter(p => p.healthy === true);
  const noPorts    = portHealth.filter(p => p.healthy === null);

  return (
    <div style={{ maxWidth: 860 }}>
      {error && (
        <div style={{
          marginBottom: 16, padding: '10px 14px', borderRadius: 6,
          background: '#2d0a0a', color: '#f87171', fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {/* Summary bar */}
      <div style={{
        display: 'flex', gap: 12, marginBottom: 28, flexWrap: 'wrap',
      }}>
        {[
          { label: 'Up', value: healthy.length, color: '#4ade80', bg: '#052e16' },
          { label: 'Down', value: unhealthy.length, color: '#f87171', bg: '#2d0a0a' },
          { label: 'No ports', value: noPorts.length, color: '#6b7280', bg: '#1c1f26' },
          { label: 'Heartbeats', value: heartbeats.length, color: '#818cf8', bg: '#1e1e3f' },
          {
            label: 'Stale',
            value: heartbeats.filter(h => isStale(h.lastBeat)).length,
            color: '#f59e0b', bg: '#2a1f00',
          },
        ].map(({ label, value, color, bg }) => (
          <div key={label} style={{
            padding: '12px 20px', borderRadius: 8, background: bg,
            border: `1px solid ${color}22`, textAlign: 'center', minWidth: 80,
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Heartbeats */}
      <Section title="Service Heartbeats">
        {heartbeats.length === 0 ? (
          <div style={{ color: '#6b7280', fontSize: 13 }}>
            {archonState ? 'No workflow:* context keys found in Archon.' : 'Loading…'}
          </div>
        ) : (
          <div style={{
            background: '#111318', border: '1px solid #1f2937',
            borderRadius: 8, overflow: 'hidden',
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1f2937' }}>
                  {['Service', 'Status', 'Last Beat', 'Current Task'].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '10px 16px',
                      color: '#6b7280', fontWeight: 500, fontSize: 11,
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heartbeats.map((hb, i) => {
                  const stale = isStale(hb.lastBeat);
                  const rel   = relativeTime(hb.lastBeat);
                  return (
                    <tr key={hb.key} style={{
                      borderBottom: i < heartbeats.length - 1 ? '1px solid #1a1f2a' : 'none',
                    }}>
                      <td style={{ padding: '12px 16px', color: '#e5e7eb', fontWeight: 500 }}>
                        <span style={{
                          display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
                          marginRight: 8,
                          background: stale ? '#f59e0b' : '#22c55e',
                        }} />
                        {hb.service}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          fontSize: 11, padding: '2px 8px', borderRadius: 4,
                          background: hb.status === 'working' ? '#052e16' : '#1c1f26',
                          color: hb.status === 'working' ? '#4ade80' : '#9ca3af',
                          fontWeight: 600,
                        }}>
                          {hb.status || '—'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ color: stale ? '#f59e0b' : '#6b7280', fontSize: 12 }}>
                          {stale && '⚠ '}{rel || '—'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: '#6b7280', fontSize: 12 }}>
                        {hb.currentTask
                          ? <span style={{ color: '#818cf8' }}>{hb.currentTask}</span>
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Port Health */}
      <Section title="Port Health">
        {portHealth.length === 0 ? (
          <div style={{ color: '#6b7280', fontSize: 13 }}>Loading…</div>
        ) : (
          <div style={{
            background: '#111318', border: '1px solid #1f2937',
            borderRadius: 8, overflow: 'hidden',
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1f2937' }}>
                  {['Service', 'Ports', 'Health'].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '10px 16px',
                      color: '#6b7280', fontWeight: 500, fontSize: 11,
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {portHealth
                  .sort((a, b) => {
                    // up first, then down, then no-ports
                    const score = x => x.healthy === true ? 0 : x.healthy === false ? 1 : 2;
                    return score(a) - score(b);
                  })
                  .map((item, i) => (
                    <tr key={item.id} style={{
                      borderBottom: i < portHealth.length - 1 ? '1px solid #1a1f2a' : 'none',
                    }}>
                      <td style={{ padding: '12px 16px', color: '#e5e7eb' }}>
                        <span style={{
                          display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
                          marginRight: 8,
                          background: item.healthy === true ? '#22c55e'
                            : item.healthy === false ? '#ef4444' : '#374151',
                        }} />
                        {item.title || item.id}
                      </td>
                      <td style={{ padding: '12px 16px', fontSize: 12 }}>
                        {item.ports?.map(p => (
                          <span key={p} style={{
                            marginRight: 4, padding: '1px 6px',
                            background: '#1c1f26', borderRadius: 3,
                            color: item.portHealth?.[p] ? '#818cf8' : '#4b5563',
                          }}>:{p}</span>
                        )) || <span style={{ color: '#4b5563' }}>—</span>}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        {item.healthy === null
                          ? <span style={{ color: '#4b5563', fontSize: 11 }}>no ports</span>
                          : <span style={{
                              fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4,
                              background: item.healthy ? '#052e16' : '#2d0a0a',
                              color: item.healthy ? '#4ade80' : '#f87171',
                            }}>
                              {item.healthy ? '✓ up' : '✗ down'}
                            </span>
                        }
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
