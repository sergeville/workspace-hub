/**
 * actions.js
 * POST /api/actions/:id/:action
 *
 * Supported actions:
 *   open-folder      → opens project folder in Finder
 *   open-vscode      → opens project in VS Code
 *   open-url         → opens first project URL in browser
 *   open-readme      → opens README.md in default app
 *   start            → spawns project process(es)
 *   stop             → kills tracked process(es)
 *   status           → returns process tracking info
 */

import { Router } from 'express';
import { getById } from '../core/registry.js';
import { openFolder, openInVSCode, openUrl, openFile } from '../utils/platform.js';
import { start, stop, getStatus, buildCommands } from '../core/processManager.js';
import { join } from 'path';
import { existsSync } from 'fs';

const router = Router();

router.post('/:id/:action', async (req, res) => {
  const project = getById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const { action } = req.params;

  try {
    switch (action) {
      case 'open-folder':
        await openFolder(project.path);
        return res.json({ ok: true, action, path: project.path });

      case 'open-vscode':
        await openInVSCode(project.path);
        return res.json({ ok: true, action, path: project.path });

      case 'open-url': {
        const url = project.urls?.[0];
        if (!url) return res.status(400).json({ error: 'No URL configured for this project' });
        await openUrl(url);
        return res.json({ ok: true, action, url });
      }

      case 'open-readme': {
        const readmePath = join(project.path, 'README.md');
        if (!existsSync(readmePath)) return res.status(404).json({ error: 'No README.md found' });
        await openFile(readmePath);
        return res.json({ ok: true, action, path: readmePath });
      }

      case 'start': {
        const commands = buildCommands(project);
        if (!commands?.length) {
          return res.status(400).json({ error: 'No start commands defined for this project' });
        }
        const pids = start(project.id, commands, project.path);
        return res.json({ ok: true, action, pids });
      }

      case 'stop': {
        const stopped = stop(project.id);
        return res.json({ ok: true, action, stopped });
      }

      case 'status': {
        const status = getStatus(project.id);
        return res.json({ ok: true, action, tracked: !!status, processes: status });
      }

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
