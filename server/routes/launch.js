/**
 * launch.js
 * GET  /api/launch/profiles  — list all launch profiles from manifest
 * POST /api/launch/:profileId — start all services in a profile sequence
 *
 * Non-blocking: kicks off all processes and returns immediately.
 * The UI polls /api/health/all to watch services come up.
 */

import { Router } from 'express';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { getById } from '../core/registry.js';
import { start, buildCommands } from '../core/processManager.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = join(__dir, '../../config/workspace.manifest.json');

async function loadManifest() {
  try {
    const raw = await readFile(MANIFEST_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const router = Router();

// GET /api/launch/profiles
router.get('/profiles', async (req, res) => {
  const manifest = await loadManifest();
  if (!manifest) return res.status(500).json({ error: 'Cannot read manifest' });
  res.json(manifest.launchProfiles || []);
});

// POST /api/launch/:profileId
// Starts all services in the profile's sequence array.
// Returns per-service result immediately (fire-and-forget start).
router.post('/:profileId', async (req, res) => {
  const manifest = await loadManifest();
  if (!manifest) return res.status(500).json({ error: 'Cannot read manifest' });

  const profile = (manifest.launchProfiles || []).find(p => p.id === req.params.profileId);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const results = [];

  for (const serviceId of profile.sequence) {
    const project = getById(serviceId);
    if (!project) {
      results.push({ id: serviceId, ok: false, reason: 'not in registry' });
      continue;
    }

    const commands = buildCommands(project);
    if (!commands?.length) {
      results.push({ id: serviceId, ok: false, reason: 'no start command defined' });
      continue;
    }

    try {
      const pids = start(serviceId, commands, project.path);
      results.push({ id: serviceId, ok: true, pids });
    } catch (err) {
      results.push({ id: serviceId, ok: false, reason: err.message });
    }
  }

  res.json({ ok: true, profile: profile.id, title: profile.title, results });
});

export default router;
