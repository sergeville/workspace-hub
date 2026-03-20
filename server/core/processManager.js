/**
 * processManager.js
 * Tracks spawned child processes for workspace projects.
 * One project can have multiple processes (frontend + backend split).
 */

import { spawn } from 'child_process';

// Map: projectId -> [{ name, cmd, pid, proc, startedAt }]
const _procs = new Map();

/**
 * Build the list of launchable commands from a project's start definition.
 * Handles pythonEnv by using the venv's interpreter directly (avoids `source` quirks).
 */
export function buildCommands(project) {
  const startDef = project.start;
  if (!startDef || typeof startDef !== 'object') return null;

  return Object.entries(startDef).map(([name, cmd]) => {
    let resolvedCmd = cmd;
    if (project.pythonEnv && /^python3?\s/.test(cmd)) {
      const pyBin = `${project.path}/${project.pythonEnv}/bin/python3`;
      resolvedCmd = resolvedCmd.replace(/^python3?/, pyBin);
    }
    return { name, cmd: resolvedCmd };
  });
}

/**
 * Start a project's processes.
 * Kills any existing tracked processes for this id first.
 * Returns array of { name, pid }.
 */
export function start(id, commands, cwd) {
  stop(id); // clean up any previous run

  const entries = commands.map(({ name, cmd }) => {
    const proc = spawn(cmd, {
      cwd,
      shell: true,
      detached: false,
      stdio: 'ignore',
    });

    proc.on('error', (err) => {
      console.error(`[pm] ${id}/${name} error: ${err.message}`);
    });
    proc.on('exit', (code) => {
      console.log(`[pm] ${id}/${name} exited (code ${code})`);
    });

    return { name, cmd, pid: proc.pid, proc, startedAt: new Date().toISOString() };
  });

  _procs.set(id, entries);
  return entries.map(e => ({ name: e.name, pid: e.pid }));
}

/**
 * Stop all processes for a project (SIGTERM).
 * Returns true if there was something to kill.
 */
export function stop(id) {
  const entries = _procs.get(id);
  if (!entries?.length) return false;
  entries.forEach(({ proc }) => {
    try { proc.kill('SIGTERM'); } catch {}
  });
  _procs.delete(id);
  return true;
}

/** True if at least one process for this id is still running. */
export function isRunning(id) {
  const entries = _procs.get(id);
  return !!(entries?.length && entries.some(e => e.proc.exitCode === null));
}

/** Get process details for a single project. Null if not tracked. */
export function getStatus(id) {
  const entries = _procs.get(id);
  if (!entries?.length) return null;
  return entries.map(e => ({
    name: e.name,
    pid: e.pid,
    running: e.proc.exitCode === null,
    startedAt: e.startedAt,
  }));
}

/** Get all currently-tracked processes across all projects. */
export function getAllRunning() {
  const result = {};
  for (const [id, entries] of _procs.entries()) {
    result[id] = entries.map(e => ({
      name: e.name,
      pid: e.pid,
      running: e.proc.exitCode === null,
      startedAt: e.startedAt,
    }));
  }
  return result;
}
