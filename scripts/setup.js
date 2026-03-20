#!/usr/bin/env node
/**
 * setup.js
 * One-time setup: checks prerequisites, configures .env, installs dependencies.
 * Run: node scripts/setup.js
 */

import { execSync, spawnSync } from 'child_process';
import { existsSync, writeFileSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as readline from 'readline';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT   = join(__dir, '..');
const ENV_PATH     = join(ROOT, '.env');
const ENV_EXAMPLE  = join(ROOT, '.env.example');
const MANIFEST_PATH = join(ROOT, 'config', 'workspace.manifest.json');
const MANIFEST_EXAMPLE = join(ROOT, 'config', 'workspace.manifest.example.json');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(r => rl.question(q, r));

function check(label, fn) {
  try {
    fn();
    console.log(`  ✓ ${label}`);
    return true;
  } catch {
    console.log(`  ✗ ${label}`);
    return false;
  }
}

function run(cmd, cwd = ROOT) {
  return spawnSync(cmd, { cwd, shell: true, stdio: 'inherit' });
}

console.log('\n=== Workspace Hub — Setup ===\n');

// 1. Check prerequisites
console.log('Checking prerequisites…');

const nodeOk = check('Node.js ≥ 18', () => {
  const v = process.versions.node.split('.').map(Number);
  if (v[0] < 18) throw new Error(`Node ${process.versions.node} is too old`);
});
check('npm', () => execSync('npm --version', { stdio: 'ignore' }));
check('Git', () => execSync('git --version', { stdio: 'ignore' }));

// Docker is optional — warn but don't block
const dockerOk = check('Docker (optional — needed for Archon)', () => {
  execSync('docker info', { stdio: 'ignore' });
});
if (!dockerOk) {
  console.log('    → Docker not running. Archon won\'t start without it.\n');
}

if (!nodeOk) {
  console.error('\nNode.js 18+ is required. Install from https://nodejs.org/ and re-run setup.');
  process.exit(1);
}

// 2. Configure .env
console.log('\nConfiguring environment…');

let workspaceRoot = '';

if (existsSync(ENV_PATH)) {
  const existing = readFileSync(ENV_PATH, 'utf-8');
  const match = existing.match(/^WORKSPACE_ROOT=(.+)$/m);
  if (match) {
    workspaceRoot = match[1].trim();
    console.log(`  .env already exists — WORKSPACE_ROOT=${workspaceRoot}`);
  }
}

if (!workspaceRoot) {
  const defaultPath = join(process.env.HOME || '~', 'Documents', 'Projects');
  workspaceRoot = await ask(`  Projects folder path [${defaultPath}]: `);
  workspaceRoot = workspaceRoot.trim() || defaultPath;

  if (!existsSync(workspaceRoot)) {
    console.warn(`  ⚠  Path does not exist: ${workspaceRoot}`);
    const cont = await ask('  Continue anyway? [y/N] ');
    if (cont.trim().toLowerCase() !== 'y') process.exit(1);
  }

  // Read example and write .env
  let envContent = `WORKSPACE_ROOT=${workspaceRoot}\nHUB_API_PORT=3022\nARCHON_API=http://127.0.0.1:8181\n`;
  if (existsSync(ENV_EXAMPLE)) {
    const example = readFileSync(ENV_EXAMPLE, 'utf-8');
    // Merge: only add keys from example that aren't already set
    for (const line of example.split('\n')) {
      const key = line.split('=')[0];
      if (key && !envContent.includes(`${key}=`)) envContent += line + '\n';
    }
  }
  writeFileSync(ENV_PATH, envContent);
  console.log(`  ✓ Wrote .env`);
}

// 3. Create workspace.manifest.json if missing
if (!existsSync(MANIFEST_PATH) && existsSync(MANIFEST_EXAMPLE)) {
  const example = readFileSync(MANIFEST_EXAMPLE, 'utf-8');
  const manifest = JSON.parse(example);
  manifest.workspaceRoot = workspaceRoot;
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('  ✓ Created config/workspace.manifest.json from example');
  console.log('    → Edit it to register your projects.');
} else if (existsSync(MANIFEST_PATH)) {
  console.log('  ✓ config/workspace.manifest.json already exists');
}

// 4. Install dependencies
console.log('\nInstalling dependencies…');

console.log('  server (root)…');
run('npm install');

console.log('  client…');
run('npm install', join(ROOT, 'client'));

// 5. Create data dir if missing
const dataDir = join(ROOT, 'data');
if (!existsSync(dataDir)) {
  run('mkdir -p data');
  console.log('  ✓ Created data/ directory');
}

// 6. Done
console.log('\n=== Setup complete ===\n');
console.log('Start the hub:');
console.log('  npm run dev:server   # terminal 1 — API on :3022');
console.log('  npm run dev:client   # terminal 2 — UI on :3021\n');
console.log('  Or: npm run dev      # both together (requires concurrently)\n');
console.log('Open: http://localhost:3021\n');

rl.close();
