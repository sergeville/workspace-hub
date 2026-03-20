import { useState } from 'react';
import { useApi, postAction } from '../hooks/useApi';

const KIND_COLORS = {
  dashboard: { bg: '#1e1b4b', text: '#a5b4fc', border: '#312e81' },
  app:       { bg: '#14532d', text: '#86efac', border: '#166534' },
  service:   { bg: '#431407', text: '#fdba74', border: '#7c2d12' },
  utility:   { bg: '#1e3a5f', text: '#93c5fd', border: '#1d4ed8' },
  idea:      { bg: '#1f2937', text: '#9ca3af', border: '#374151' },
  unknown:   { bg: '#1f2937', text: '#6b7280', border: '#374151' },
};

const S = {
  toolbar: { display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' },
  search: {
    flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 6,
    background: '#111827', border: '1px solid #374151', color: '#f3f4f6',
    fontSize: 13, outline: 'none',
  },
  filter: {
    padding: '8px 12px', borderRadius: 6, background: '#111827',
    border: '1px solid #374151', color: '#d1d5db', fontSize: 13, cursor: 'pointer',
  },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 },
  card: {
    background: '#111827', border: '1px solid #1f2937', borderRadius: 8,
    padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8,
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: 8 },
  kindBadge: (kind) => {
    const c = KIND_COLORS[kind] || KIND_COLORS.unknown;
    return { padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: c.bg, color: c.text, border: `1px solid ${c.border}` };
  },
  title: { fontWeight: 600, fontSize: 14, color: '#f9fafb', flex: 1 },
  meta: { fontSize: 12, color: '#6b7280' },
  ports: { display: 'flex', gap: 4, flexWrap: 'wrap' },
  port: {
    padding: '2px 6px', borderRadius: 3, fontSize: 11, background: '#1f2937',
    color: '#9ca3af', border: '1px solid #374151', fontFamily: 'monospace',
  },
  actions: { display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' },
  btn: (variant = 'ghost') => ({
    padding: '4px 10px', borderRadius: 4, fontSize: 12, fontWeight: 500, cursor: 'pointer',
    border: variant === 'primary' ? '1px solid #4f46e5' : '1px solid #374151',
    background: variant === 'primary' ? '#4f46e5' : 'transparent',
    color: variant === 'primary' ? '#fff' : '#9ca3af',
    transition: 'opacity 0.1s',
  }),
};

const ALL_KINDS = ['all', 'dashboard', 'app', 'service', 'utility', 'idea', 'unknown'];

export default function Projects() {
  const { data: projects, loading } = useApi('/api/projects', 60000);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');

  const filtered = (projects || []).filter(p => {
    const matchKind = kindFilter === 'all' || p.kind === kindFilter;
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.id.toLowerCase().includes(search.toLowerCase());
    return matchKind && matchSearch;
  });

  async function action(id, act) {
    await postAction(id, act);
  }

  if (loading) return <div style={{ color: '#6b7280', padding: 20 }}>Loading projects...</div>;

  return (
    <div>
      <div style={S.toolbar}>
        <input
          style={S.search}
          placeholder="Search projects..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select style={S.filter} value={kindFilter} onChange={e => setKindFilter(e.target.value)}>
          {ALL_KINDS.map(k => <option key={k} value={k}>{k === 'all' ? 'All kinds' : k}</option>)}
        </select>
        <span style={{ fontSize: 12, color: '#6b7280' }}>{filtered.length} projects</span>
      </div>

      <div style={S.grid}>
        {filtered.map(p => (
          <div key={p.id} style={S.card}>
            <div style={S.cardHeader}>
              <span style={S.kindBadge(p.kind)}>{p.kind}</span>
              <span style={S.title}>{p.title}</span>
              {p.group && <span style={{ fontSize: 11, color: '#6b7280' }}>{p.group}</span>}
            </div>

            {p.ports?.length > 0 && (
              <div style={S.ports}>
                {p.ports.map(port => (
                  <span key={port} style={S.port}>:{port}</span>
                ))}
              </div>
            )}

            {p.dependsOn?.length > 0 && (
              <div style={S.meta}>
                Depends on: {p.dependsOn.join(', ')}
                {p.dependsOn.includes('archon') && <span style={{ color: '#f97316', marginLeft: 4 }}>⚡</span>}
              </div>
            )}

            <div style={S.actions}>
              <button style={S.btn()} onClick={() => action(p.id, 'open-folder')}>Folder</button>
              <button style={S.btn()} onClick={() => action(p.id, 'open-vscode')}>VS Code</button>
              {p.urls?.[0] && (
                <button style={S.btn('primary')} onClick={() => action(p.id, 'open-url')}>
                  Open ↗
                </button>
              )}
              {p._hasReadme && (
                <button style={S.btn()} onClick={() => action(p.id, 'open-readme')}>README</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
