/**
 * archonClient.js
 * Thin fetch wrapper for the Archon API.
 * All external Archon calls go through here — keeps the URL in one place.
 */

const BASE = process.env.ARCHON_API || 'http://127.0.0.1:8181';
const TIMEOUT_MS = 3000;

async function fetchArchon(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Returns true if Archon is reachable
export async function ping() {
  try {
    await fetchArchon('/health');
    return true;
  } catch {
    // Try the context endpoint as fallback (some versions don't have /health)
    try {
      await fetchArchon('/api/context');
      return true;
    } catch {
      return false;
    }
  }
}

// Get a single context key value
export async function getContext(key) {
  try {
    const data = await fetchArchon(`/api/context/${encodeURIComponent(key)}`);
    return data?.value || null;
  } catch {
    return null;
  }
}

// Get all context keys matching a prefix pattern
export async function getContextAll() {
  try {
    const data = await fetchArchon('/api/context');
    return data?.context || data || [];
  } catch {
    return [];
  }
}

// Get the full Archon state useful for the hub
export async function getState() {
  const [reachable, allContext] = await Promise.all([
    ping(),
    getContextAll(),
  ]);

  const contextMap = {};
  if (Array.isArray(allContext)) {
    for (const item of allContext) {
      contextMap[item.context_key] = item.value;
    }
  }

  const claudeCtx = contextMap['workflow:claude'] || null;
  const epicCtx = contextMap['bmad_current_epic'] || null;
  const sprintCtx = contextMap['bmad_sprint_goal'] || null;

  // Detect workflow:* heartbeat keys
  const workflowKeys = Object.entries(contextMap)
    .filter(([k]) => k.startsWith('workflow:'))
    .map(([k, v]) => ({
      key: k,
      service: k.replace('workflow:', ''),
      status: v?.status || 'unknown',
      lastBeat: v?.last_beat || null,
      currentTask: v?.current_task || null,
    }));

  // BMAD gate signals
  const bmadGate = {
    storyExists: false,     // checked externally by actions route
    sprintInProgress: !!(epicCtx?.status === 'in-progress'),
    currentTaskSet: !!(claudeCtx?.current_task),
    currentTask: claudeCtx?.current_task || null,
    epic: epicCtx,
    sprint: sprintCtx,
  };

  return {
    reachable,
    workflowKeys,
    bmadGate,
    claudeStatus: claudeCtx?.status || null,
    claudeLastBeat: claudeCtx?.last_beat || null,
  };
}
