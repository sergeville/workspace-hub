/**
 * scanner.js
 * Walks WORKSPACE_ROOT, reads .project.json where present,
 * infers metadata from package.json / server.py / docker-compose.yml,
 * merges with workspace.manifest.json entries.
 * Returns a normalized project registry array.
 */

import { readdir, readFile, stat } from 'fs/promises';
import { join, basename, resolve } from 'path';
import { existsSync } from 'fs';

// Folders to skip when walking the projects root
const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', '.venv', 'venv', 'dist', '.DS_Store', 'shared', '.ideas']);

// Infer project kind from folder structure / files present
function inferKind(files, id) {
  if (['Archon', 'Control-Plane'].includes(id)) return 'service';
  if (['Alfred'].includes(id)) return 'service';
  if (files.includes('docker-compose.yml') || files.includes('docker-compose.yaml')) return 'service';
  if (id.includes('dashboard') || id.includes('Dashboard')) return 'dashboard';
  if (id.includes('monitor') || id.includes('viewer') || id.includes('watchdog')) return 'utility';
  if (id.includes('idea') || id.includes('Idea')) return 'app';
  if (id.includes('hub') || id.includes('launcher')) return 'utility';
  if (id.includes('boardroom') || id.includes('panel') || id.includes('workflow')) return 'dashboard';
  if (files.includes('package.json') || files.includes('server.py')) return 'app';
  return 'unknown';
}

// Infer service type from files present
function inferServiceType(files) {
  if (files.includes('docker-compose.yml') || files.includes('docker-compose.yaml')) return 'docker';
  if (files.includes('server.py') || files.includes('api_server.py')) return 'local-python';
  if (files.includes('package.json')) return 'local-node';
  return 'unknown';
}

// Derive a clean ID from folder name
function toId(folderName) {
  return folderName
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

// Classify as idea/experiment based on name patterns
function isIdeaStage(folderName) {
  const lower = folderName.toLowerCase();
  return (
    lower.includes('idea') ||
    lower.includes('hvac') ||
    lower.includes('experiment') ||
    lower.includes('myexperiment') ||
    lower.endsWith('_ideas') ||
    ['RecordMinutes', 'auto-video', 'icloud-menubar', 'issue-tracking-system',
     'Idea-to-Sprint', 'archon-knowledge-local', 'HomeAssistant'].some(
      n => folderName.toLowerCase() === n.toLowerCase()
    )
  );
}

// Read and parse a JSON file safely; returns null on any error
async function readJson(filePath) {
  try {
    const raw = await readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Build a normalized project entry from folder + optional .project.json
async function buildEntry(folderPath, folderName, manifestEntry = null) {
  let files = [];
  try {
    files = await readdir(folderPath);
  } catch {
    // unreadable folder — skip
    return null;
  }

  // Read .project.json if present
  const projectJson = await readJson(join(folderPath, '.project.json'));

  // Read package.json for extra context
  const pkgJson = await readJson(join(folderPath, 'package.json'));

  // Determine ID: manifest wins, then .project.json, then folder slug
  const id = manifestEntry?.id || projectJson?.id || toId(folderName);

  // Determine kind
  const kind = manifestEntry?.kind || projectJson?.kind ||
    inferKind(files, folderName);

  // Idea-stage override: if no explicit kind in manifest/.project.json AND folder looks like an idea, force it
  const kindIsExplicit = !!(manifestEntry?.kind || projectJson?.kind);
  const finalKind = (!kindIsExplicit && isIdeaStage(folderName)) ? 'idea' : kind;

  // Merge all metadata sources — manifest wins, .project.json next, inferred last
  const entry = {
    id,
    title: manifestEntry?.title || projectJson?.title || folderName,
    path: folderPath,
    kind: finalKind,
    category: manifestEntry?.category || projectJson?.category || null,
    group: manifestEntry?.group || projectJson?.group || null,
    serviceType: manifestEntry?.serviceType || projectJson?.serviceType ||
      inferServiceType(files),
    ports: manifestEntry?.ports || projectJson?.ports || [],
    urls: manifestEntry?.urls || projectJson?.urls || [],
    start: manifestEntry?.start || projectJson?.start || null,
    stop: manifestEntry?.stop || projectJson?.stop || null,
    dependsOn: manifestEntry?.dependsOn || projectJson?.dependsOn || [],
    pythonEnv: manifestEntry?.pythonEnv || projectJson?.pythonEnv || null,
    healthChecks: manifestEntry?.healthChecks || projectJson?.healthChecks || [],
    heartbeatKey: manifestEntry?.heartbeatKey || projectJson?.heartbeatKey || null,
    tags: manifestEntry?.tags || projectJson?.tags || [],
    notes: manifestEntry?.notes || projectJson?.notes || null,
    status: manifestEntry?.status || projectJson?.status || 'unknown',
    // Meta — where did this come from?
    _source: manifestEntry ? 'manifest' : projectJson ? 'project-json' : 'inferred',
    _hasReadme: files.includes('README.md') || files.includes('readme.md'),
    _hasDocker: files.includes('docker-compose.yml') || files.includes('docker-compose.yaml'),
    _hasPkg: files.includes('package.json'),
    _hasPython: files.includes('server.py') || files.includes('api_server.py') || files.includes('requirements.txt'),
  };

  return entry;
}

/**
 * scan()
 * Main entry point. Returns the full normalized registry.
 */
export async function scan() {
  const workspaceRoot = process.env.WORKSPACE_ROOT;
  if (!workspaceRoot) throw new Error('WORKSPACE_ROOT is not set');

  // Load workspace manifest if present
  const manifestPath = new URL('../../config/workspace.manifest.json', import.meta.url).pathname;
  const manifest = await readJson(manifestPath);
  const manifestMap = new Map();
  const allManifestEntries = [...(manifest?.projects || []), ...(manifest?.services || [])];
  for (const p of allManifestEntries) {
    const key = basename(p.path || p.id);
    manifestMap.set(key, p);
  }

  // Walk workspace root (one level deep — projects are direct children)
  let folders = [];
  try {
    const entries = await readdir(workspaceRoot, { withFileTypes: true });
    folders = entries.filter(e => e.isDirectory() && !SKIP_DIRS.has(e.name));
  } catch (err) {
    throw new Error(`Cannot read WORKSPACE_ROOT: ${workspaceRoot} — ${err.message}`);
  }

  const registry = [];
  for (const folder of folders) {
    const folderPath = join(workspaceRoot, folder.name);
    const manifestEntry = manifestMap.get(folder.name) || null;
    const entry = await buildEntry(folderPath, folder.name, manifestEntry);
    if (entry) registry.push(entry);
  }

  // Also add manifest-defined services that are NOT in the folder (e.g. docker-only services)
  if (manifest?.services) {
    for (const svc of manifest.services) {
      const alreadyPresent = registry.some(r => r.id === svc.id);
      if (!alreadyPresent) {
        registry.push({
          ...svc,
          path: svc.path ? join(workspaceRoot, svc.path) : null,
          _source: 'manifest-service',
          _hasReadme: false,
          _hasDocker: svc.serviceType === 'docker',
          _hasPkg: false,
          _hasPython: false,
        });
      }
    }
  }

  return registry;
}
