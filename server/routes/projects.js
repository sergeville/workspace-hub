import { Router } from 'express';
import { getAll, getMeta, forceRefresh } from '../core/registry.js';

const router = Router();

// GET /api/projects — full registry
router.get('/', (req, res) => {
  const projects = getAll();

  // Optional filter by kind
  const { kind, group, status } = req.query;
  let filtered = projects;
  if (kind) filtered = filtered.filter(p => p.kind === kind);
  if (group) filtered = filtered.filter(p => p.group === group);
  if (status) filtered = filtered.filter(p => p.status === status);

  res.json(filtered);
});

// GET /api/projects/meta — counts and summary
router.get('/meta', (req, res) => {
  res.json(getMeta());
});

// GET /api/projects/:id — single project
router.get('/:id', (req, res) => {
  const project = getAll().find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });
  res.json(project);
});

// POST /api/projects/refresh — force rescan
router.post('/refresh', async (req, res) => {
  await forceRefresh();
  res.json({ ok: true, count: getAll().length });
});

export default router;
