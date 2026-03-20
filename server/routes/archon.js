import { Router } from 'express';
import { getState } from '../core/archonClient.js';

const router = Router();

// GET /api/archon/state — full Archon health + context + BMAD gate
router.get('/state', async (req, res) => {
  const state = await getState();
  res.json(state);
});

export default router;
