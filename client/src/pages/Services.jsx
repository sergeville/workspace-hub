import { useApi } from '../hooks/useApi';

const S = {
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', fontSize: 11, color: '#6b7280', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '8px 12px', borderBottom: '1px solid #1f2937' },
  td: { padding: '10px 12px', borderBottom: '1px solid #111827', fontSize: 13 },
  healthDot: (healthy) => ({
    width: 8, height: 8, borderRadius: '50%', display: 'inline-block',
    background: healthy === true ? '#10b981' : healthy === false ? '#ef4444' : '#6b7280',
    marginRight: 6,
  }),
  portBadge: (open) => ({
    padding: '2px 6px', borderRadius: 3, fontSize: 11, fontFamily: 'monospace',
    background: open ? '#064e3b' : '#1f2937',
    color: open ? '#34d399' : '#6b7280',
    border: `1px solid ${open ? '#065f46' : '#374151'}`,
    marginRight: 3,
  }),
  archonRow: { background: '#1c1917' },
  typeBadge: {
    docker: { bg: '#1e3a5f', color: '#93c5fd' },
    'local-python': { bg: '#1a1f2e', color: '#c084fc' },
    'local-node': { bg: '#14532d', color: '#86efac' },
    local: { bg: '#14532d', color: '#86efac' },
    unknown: { bg: '#1f2937', color: '#6b7280' },
  },
};

export default function Services() {
  const { data: projects, loading: projectsLoading } = useApi('/api/projects', 30000);
  const { data: health, loading: healthLoading } = useApi('/api/health/all', 15000);

  const healthMap = {};
  if (health) {
    for (const h of health) healthMap[h.id] = h;
  }

  // Show everything that has ports or is a service/utility kind
  const visible = (projects || []).filter(p =>
    p.kind === 'service' || p.kind === 'dashboard' || p.kind === 'utility' || (p.ports?.length > 0)
  ).sort((a, b) => {
    // Archon always first
    if (a.id === 'archon') return -1;
    if (b.id === 'archon') return 1;
    return a.title.localeCompare(b.title);
  });

  if (projectsLoading || healthLoading) return <div style={{ color: '#6b7280', padding: 20 }}>Loading services...</div>;

  const typeStyle = (type) => {
    const s = S.typeBadge[type] || S.typeBadge.unknown;
    return { padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: s.bg, color: s.color };
  };

  return (
    <div>
      <div style={{ marginBottom: 12, fontSize: 12, color: '#6b7280' }}>
        {visible.length} services · Health checks run every 15s
      </div>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}>Service</th>
            <th style={S.th}>Type</th>
            <th style={S.th}>Ports</th>
            <th style={S.th}>Depends on</th>
            <th style={S.th}>Health</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(p => {
            const h = healthMap[p.id];
            const isHealthy = h?.healthy;
            const portHealth = h?.portHealth || {};

            return (
              <tr key={p.id} style={p.id === 'archon' ? S.archonRow : {}}>
                <td style={S.td}>
                  <span style={S.healthDot(isHealthy)} />
                  <span style={{ color: p.id === 'archon' ? '#fb923c' : '#f3f4f6', fontWeight: p.id === 'archon' ? 600 : 400 }}>
                    {p.title}
                  </span>
                  {p.id === 'archon' && <span style={{ marginLeft: 6, fontSize: 11, color: '#fb923c' }}>CORE</span>}
                </td>
                <td style={S.td}>
                  <span style={typeStyle(p.serviceType)}>{p.serviceType || '—'}</span>
                </td>
                <td style={S.td}>
                  {p.ports?.map(port => (
                    <span key={port} style={S.portBadge(portHealth[port])}>
                      :{port}
                    </span>
                  ))}
                  {(!p.ports || p.ports.length === 0) && <span style={{ color: '#4b5563' }}>—</span>}
                </td>
                <td style={{ ...S.td, color: p.dependsOn?.length ? '#9ca3af' : '#4b5563', fontSize: 12 }}>
                  {p.dependsOn?.join(', ') || '—'}
                </td>
                <td style={S.td}>
                  {isHealthy === true && <span style={{ color: '#10b981', fontSize: 12 }}>✓ up</span>}
                  {isHealthy === false && <span style={{ color: '#ef4444', fontSize: 12 }}>✗ down</span>}
                  {isHealthy === null && <span style={{ color: '#6b7280', fontSize: 12 }}>no ports</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
