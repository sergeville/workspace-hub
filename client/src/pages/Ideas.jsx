import { useState, useEffect } from 'react';

const API = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:3022';

const KIND_ORDER = ['idea', 'app', 'unknown'];

function kindLabel(kind) {
  return { idea: 'idea', app: 'early-stage', unknown: 'unclassified' }[kind] || kind;
}

function kindColor(kind) {
  return {
    idea:    { bg: '#1e1e3f', color: '#818cf8' },
    app:     { bg: '#0f2a0f', color: '#4ade80' },
    unknown: { bg: '#1c1f26', color: '#6b7280' },
  }[kind] || { bg: '#1c1f26', color: '#9ca3af' };
}

function IdeaCard({ project }) {
  const kc = kindColor(project.kind);

  function openFolder() {
    fetch(`${API}/api/actions/${project.id}/open-folder`, { method: 'POST' }).catch(() => {});
  }
  function openVSCode() {
    fetch(`${API}/api/actions/${project.id}/open-vscode`, { method: 'POST' }).catch(() => {});
  }

  return (
    <div style={{
      background: '#111318', border: '1px solid #1f2937', borderRadius: 8,
      padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: 14 }}>{project.title}</span>
          {project.group && (
            <span style={{ marginLeft: 8, fontSize: 11, color: '#6b7280' }}>{project.group}</span>
          )}
        </div>
        <span style={{
          fontSize: 11, padding: '2px 8px', borderRadius: 4,
          background: kc.bg, color: kc.color, fontWeight: 600, flexShrink: 0,
        }}>
          {kindLabel(project.kind)}
        </span>
      </div>

      {project.notes && (
        <div style={{ fontSize: 12, color: '#9ca3af', lineHeight: 1.5 }}>{project.notes}</div>
      )}

      {project.tags?.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {project.tags.map(tag => (
            <span key={tag} style={{
              fontSize: 11, padding: '1px 7px', borderRadius: 3,
              background: '#1c1f26', color: '#6b7280',
            }}>
              {tag}
            </span>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button
          onClick={openFolder}
          style={{
            fontSize: 11, padding: '4px 10px', borderRadius: 4,
            border: '1px solid #374151', background: 'transparent',
            color: '#9ca3af', cursor: 'pointer',
          }}
        >
          Finder
        </button>
        <button
          onClick={openVSCode}
          style={{
            fontSize: 11, padding: '4px 10px', borderRadius: 4,
            border: '1px solid #374151', background: 'transparent',
            color: '#9ca3af', cursor: 'pointer',
          }}
        >
          VS Code
        </button>
      </div>
    </div>
  );
}

export default function Ideas() {
  const [projects, setProjects] = useState([]);
  const [filter, setFilter]     = useState('');
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    fetch(`${API}/api/projects`)
      .then(r => r.json())
      .then(all => {
        // Idea-stage: explicit kind=idea, OR unclassified with no ports/start
        const ideas = all.filter(p =>
          p.kind === 'idea' ||
          p.kind === 'unknown' ||
          (p._source === 'inferred' && !p.ports?.length && !p.start)
        );
        setProjects(ideas);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = projects.filter(p =>
    !filter ||
    p.title.toLowerCase().includes(filter.toLowerCase()) ||
    p.tags?.some(t => t.toLowerCase().includes(filter.toLowerCase())) ||
    p.notes?.toLowerCase().includes(filter.toLowerCase())
  );

  // Group by kind
  const grouped = KIND_ORDER.reduce((acc, k) => {
    const items = filtered.filter(p => p.kind === k);
    if (items.length) acc[k] = items;
    return acc;
  }, {});

  return (
    <div style={{ maxWidth: 900 }}>
      {/* Search */}
      <div style={{ marginBottom: 20 }}>
        <input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter by name, tag, or notes…"
          style={{
            width: '100%', maxWidth: 360, padding: '8px 12px',
            borderRadius: 6, border: '1px solid #374151',
            background: '#111318', color: '#e5e7eb', fontSize: 13,
            outline: 'none', boxSizing: 'border-box',
          }}
        />
        <span style={{ marginLeft: 12, color: '#6b7280', fontSize: 12 }}>
          {filtered.length} project{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {loading && <div style={{ color: '#6b7280', fontSize: 13 }}>Loading…</div>}

      {!loading && filtered.length === 0 && (
        <div style={{ color: '#6b7280', fontSize: 13 }}>
          {filter ? 'No matches.' : 'No idea-stage projects found in registry.'}
        </div>
      )}

      {Object.entries(grouped).map(([kind, items]) => (
        <div key={kind} style={{ marginBottom: 32 }}>
          <div style={{
            fontSize: 11, fontWeight: 600, color: '#6b7280',
            textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12,
          }}>
            {kindLabel(kind)} — {items.length}
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 12,
          }}>
            {items.map(p => <IdeaCard key={p.id} project={p} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
