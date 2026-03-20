/**
 * seed-projects.js
 * Generates .project.json files for priority projects from workspace.manifest.json
 * Safe to run: only creates file if not present. Pass --force to overwrite.
 */

import 'dotenv/config';
import { readFile, writeFile, access } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = process.env.WORKSPACE_ROOT;
const FORCE = process.argv.includes('--force');

const manifestPath = join(__dir, '../config/workspace.manifest.json');

async function main() {
  if (!WORKSPACE_ROOT) throw new Error('WORKSPACE_ROOT not set — check .env');

  const raw = await readFile(manifestPath, 'utf-8');
  const manifest = JSON.parse(raw);

  const all = [...(manifest.projects || []), ...(manifest.services || [])];

  let created = 0, skipped = 0;

  for (const p of all) {
    if (!p.path) continue;

    const projectDir = p.path.startsWith('/') ? p.path : join(WORKSPACE_ROOT, p.path);
    const outPath = join(projectDir, '.project.json');

    // Check if target dir exists
    try {
      await access(projectDir);
    } catch {
      console.log(`  SKIP ${p.id} — dir not found: ${projectDir}`);
      skipped++;
      continue;
    }

    // Skip if already exists and not forcing
    if (!FORCE) {
      try {
        await access(outPath);
        console.log(`  EXISTS ${p.id} — skipping (use --force to overwrite)`);
        skipped++;
        continue;
      } catch {
        // doesn't exist, will create
      }
    }

    // Build the .project.json — include only the useful subset, not internal _source fields
    const projectJson = {
      id: p.id,
      title: p.title,
      kind: p.kind,
      group: p.group || null,
      serviceType: p.serviceType || null,
      ports: p.ports || [],
      urls: p.urls || [],
      start: p.start || null,
      stop: p.stop || null,
      dependsOn: p.dependsOn || [],
      healthChecks: p.healthChecks || [],
      heartbeatKey: p.heartbeatKey || null,
      tags: p.tags || [],
      status: p.status || 'active',
      notes: p.notes || null,
    };

    // Remove null values for cleanliness
    for (const key of Object.keys(projectJson)) {
      if (projectJson[key] === null) delete projectJson[key];
    }

    await writeFile(outPath, JSON.stringify(projectJson, null, 2) + '\n');
    console.log(`  CREATED ${p.id} → ${outPath}`);
    created++;
  }

  console.log(`\nDone: ${created} created, ${skipped} skipped`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
