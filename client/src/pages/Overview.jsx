import { useApi } from '../hooks/useApi';

const S = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 },
  card: { background: '#111827', border: '1px solid #1f2937', borderRadius: 8, padding: '16px 20px' },
  cardTitle: { fontSize: 12, color: '#6b7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' },
  cardValue: { fontSize: 28, fontWeight: 700, color: '#f9fafb' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 13, fontWeight: 600, color: '#9ca3af', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' },
  archonCard: (ok) => ({
    background: ok ? '#064e3b' : '#7f1d1d',
    border: `1px solid ${ok ? '#065f46' : '#991b1b'}`,
    borderRadius: 8, padding: '14px 18px',
    display: 'flex', alignItems: 'center', gap: 12,
    marginBottom: 16,
  }),
  dot: (ok) => ({
    width: 10, height: 10, borderRadius: '50%',
    background: ok ? '#10b981' : '#ef4444',
    flexShrink: 0,
  }),
  gateRow: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 },
  gateBadge: (ok) => ({
    padding: '4px 10px', borderRadius: 4, fontSize: 12, fontWeight: 500,
    background: ok ? '#064e3b' : '#1f2937',
    color: ok ? '#34d399' : '#6b7280',
    border: `1px solid ${ok ? '#065f46' : '#374151'}`,
  }),
  heartbeatRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  hbBadge: (fresh) => ({
    padding: '4px 10px', borderRadius: 4, fontSize: 12,
    background: fresh ? '#1e1b4b' : '#1f2937',
    color: fresh ? '#a5b4fc' : '#6b7280',
    border: `1px solid ${fresh ? '#312e81' : '#374151'}`,
  }),
};

function staleness(lastBeat) {
  if (!lastBeat) return Infinity;
  return (Date.now() - new Date(lastBeat).getTime()) / 1000 / 60; // minutes
}

export default function Overview() {
  const { data: meta } = useApi('/api/projects/meta', 30000);
  const { data: archon, loading: archonLoading } = useApi('/api/archon/state', 15000);

  const archonOk = archon?.reachable === true;
  const gate = archon?.bmadGate;

  return (
    <div>
      {/* Archon status — always first */}
      <div style={S.archonCard(archonOk)}>
        <div style={S.dot(archonOk)} />
        <div>
          <div style={{ fontWeight: 600, color: '#fff', fontSize: 15 }}>
            Archon {archonOk ? '— Reachable' : '— Unreachable'}
          </div>
          {archon?.claudeLastBeat && (
            <div style={{ fontSize: 12, color: archonOk ? '#6ee7b7' : '#fca5a5', marginTop: 2 }}>
              Last beat: {new Date(archon.claudeLastBeat).toLocaleTimeString()}
            </div>
          )}
        </div>
        {archon?.claudeStatus && (
          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#a5b4fc', background: '#1e1b4b', border: '1px solid #312e81', borderRadius: 4, padding: '2px 8px' }}>
            Claude: {archon.claudeStatus}
          </span>
        )}
      </div>

      {/* BMAD gate */}
      {gate && (
        <div style={S.section}>
          <div style={S.sectionTitle}>BMAD Gate</div>
          <div style={S.gateRow}>
            <span style={S.gateBadge(gate.sprintInProgress)}>
              {gate.sprintInProgress ? '✓' : '✗'} Sprint in-progress
            </span>
            <span style={S.gateBadge(gate.currentTaskSet)}>
              {gate.currentTaskSet ? '✓' : '✗'} Task set{gate.currentTask ? `: ${gate.currentTask}` : ''}
            </span>
            {gate.epic && (
              <span style={S.gateBadge(true)}>
                Epic: {gate.epic.title}
              </span>
            )}
            {gate.sprint && (
              <span style={{ ...S.gateBadge(true), color: '#d1d5db' }}>
                {gate.sprint.sprint}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Counts */}
      {meta && (
        <div style={S.section}>
          <div style={S.sectionTitle}>Workspace</div>
          <div style={S.grid}>
            <div style={S.card}>
              <div style={S.cardTitle}>Total Projects</div>
              <div style={S.cardValue}>{meta.count}</div>
            </div>
            {Object.entries(meta.byKind).map(([kind, count]) => (
              <div key={kind} style={S.card}>
                <div style={S.cardTitle}>{kind}</div>
                <div style={{ ...S.cardValue, fontSize: 22 }}>{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Heartbeats */}
      {archon?.workflowKeys?.length > 0 && (
        <div style={S.section}>
          <div style={S.sectionTitle}>Service Heartbeats</div>
          <div style={S.heartbeatRow}>
            {archon.workflowKeys.map(wf => {
              const age = staleness(wf.lastBeat);
              const fresh = age < 120; // 2h
              return (
                <span key={wf.key} style={S.hbBadge(fresh)}>
                  {wf.service} {fresh ? '✓' : '⚠ stale'}
                  {wf.lastBeat && (
                    <span style={{ marginLeft: 4, opacity: 0.7 }}>
                      {Math.round(age)}m ago
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
