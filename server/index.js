import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { init as initRegistry } from './core/registry.js';
import projectsRouter from './routes/projects.js';
import healthRouter from './routes/health.js';
import archonRouter from './routes/archon.js';
import actionsRouter from './routes/actions.js';
import launchRouter from './routes/launch.js';

const app = express();
const PORT = process.env.HUB_API_PORT || 3022;

app.use(cors());
app.use(express.json());

// API routes
app.use('/api/projects', projectsRouter);
app.use('/api/health', healthRouter);
app.use('/api/archon', archonRouter);
app.use('/api/actions', actionsRouter);
app.use('/api/launch', launchRouter);

// Basic readiness check
app.get('/api/ping', (req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

// Init registry (scan projects) then start server
initRegistry().then(() => {
  app.listen(PORT, () => {
    console.log(`[workspace-hub] API server running on http://127.0.0.1:${PORT}`);
    console.log(`[workspace-hub] WORKSPACE_ROOT: ${process.env.WORKSPACE_ROOT}`);
  });
}).catch(err => {
  console.error('[workspace-hub] Failed to init registry:', err);
  process.exit(1);
});
