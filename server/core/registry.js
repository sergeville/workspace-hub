/**
 * registry.js
 * In-memory project registry with periodic refresh.
 * Backed by a flat JSON cache (data/registry.cache.json).
 */

import { scan } from './scanner.js';
import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dir = dirname(fileURLToPath(import.meta.url));
const CACHE_PATH = join(__dir, '../../data/registry.cache.json');
const REFRESH_INTERVAL_MS = 60_000; // rescan every 60s

let _registry = [];
let _lastScanned = null;
let _refreshTimer = null;

async function refresh() {
  try {
    _registry = await scan();
    _lastScanned = new Date().toISOString();
    // Write cache (fire-and-forget)
    writeFile(CACHE_PATH, JSON.stringify({ lastScanned: _lastScanned, projects: _registry }, null, 2))
      .catch(() => {}); // non-fatal
    console.log(`[registry] Scanned ${_registry.length} projects`);
  } catch (err) {
    console.error('[registry] Scan failed:', err.message);
    // Try loading from cache as fallback
    if (_registry.length === 0) {
      try {
        const raw = await readFile(CACHE_PATH, 'utf-8');
        const cached = JSON.parse(raw);
        _registry = cached.projects || [];
        _lastScanned = cached.lastScanned;
        console.log(`[registry] Loaded ${_registry.length} projects from cache`);
      } catch {
        // Cache also missing — start empty
      }
    }
  }
}

export async function init() {
  await refresh();
  _refreshTimer = setInterval(refresh, REFRESH_INTERVAL_MS);
}

export function getAll() {
  return _registry;
}

export function getById(id) {
  return _registry.find(p => p.id === id) || null;
}

export function getMeta() {
  return {
    count: _registry.length,
    lastScanned: _lastScanned,
    byKind: _registry.reduce((acc, p) => {
      acc[p.kind] = (acc[p.kind] || 0) + 1;
      return acc;
    }, {}),
  };
}

export function forceRefresh() {
  return refresh();
}
