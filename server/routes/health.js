import { Router } from 'express';
import { getAll, getById } from '../core/registry.js';
import { isPortOpen, checkPorts } from '../core/portCheck.js';

const router = Router();

// GET /api/health/all — port health for every registered service
router.get('/all', async (req, res) => {
  const projects = getAll();
  const allPorts = [...new Set(projects.flatMap(p => p.ports || []))].filter(Boolean);
  const results = await checkPorts(allPorts);

  // Map back to projects
  const projectHealth = projects.map(p => ({
    id: p.id,
    title: p.title,
    ports: p.ports || [],
    portHealth: Object.fromEntries((p.ports || []).map(port => [port, results[port] ?? null])),
    healthy: (p.ports || []).length === 0 ? null : (p.ports || []).every(port => results[port] === true),
  }));

  res.json(projectHealth);
});

// GET /api/health/:id — health for a single project
router.get('/:id', async (req, res) => {
  const project = getById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });

  const ports = project.ports || [];
  const results = await checkPorts(ports);

  res.json({
    id: project.id,
    ports,
    portHealth: results,
    healthy: ports.length === 0 ? null : ports.every(p => results[p] === true),
  });
});

export default router;
