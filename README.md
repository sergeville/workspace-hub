# Workspace Hub

A local-first project control center for managing, launching, and monitoring a workspace full of local services, dashboards, and projects.

Runs as a local web app — no cloud, no Electron. Open a browser, see everything.

---

## What it does

| Tab | Purpose |
|-----|---------|
| **Overview** | Archon status, BMAD sprint gate, workspace counts, service heartbeats |
| **Projects** | Full project registry with kind, ports, URLs, and quick actions |
| **Services** | Health check for every registered service (port probe every 15s) |
| **Startup** | Launch profiles — bring a stack online with one click |
| **Observability** | Heartbeat staleness, port health summary |
| **Ideas** | Idea-stage and unclassified project browser |

---

## Stack

- **Backend**: Node.js + Express (`:3022`)
- **Frontend**: React + Vite (`:3021`)
- **Config**: `config/workspace.manifest.json` — source of truth for all projects
- **Archon**: treated as core infrastructure — hub shows its status prominently

---

## Setup

### Prerequisites

- Node.js 18+
- npm
- Git
- Docker (optional — required only for Archon)

### First-time setup

```bash
git clone <repo-url>
cd workspace-hub
node scripts/setup.js
```

The setup script will:
1. Check prerequisites
2. Ask for your Projects folder path
3. Write `.env`
4. Copy `workspace.manifest.example.json` → `workspace.manifest.json`
5. Install all dependencies

### Start

```bash
# Two terminals:
npm run dev:server   # API on http://127.0.0.1:3022
npm run dev:client   # UI  on http://localhost:3021

# Or both at once:
npm run dev
```

Open **http://localhost:3021**

---

## Configuration

### `.env`

```env
WORKSPACE_ROOT=/path/to/your/Projects
HUB_API_PORT=3022
ARCHON_API=http://127.0.0.1:8181
```

### `config/workspace.manifest.json`

Registers your projects with metadata: ports, start commands, dependencies, health checks.

Copy from `config/workspace.manifest.example.json` and edit to match your workspace.

Key fields per project:

```json
{
  "id": "my-app",
  "title": "My App",
  "path": "my-app",
  "kind": "app",
  "serviceType": "local-node",
  "ports": [3010],
  "urls": ["http://127.0.0.1:3010"],
  "start": { "default": "npm run dev" },
  "dependsOn": ["archon"],
  "healthChecks": [{ "type": "port", "port": 3010 }]
}
```

Projects not in the manifest are auto-discovered by scanning the workspace root.

---

## Launch Profiles

Define named startup sequences in `workspace.manifest.json`:

```json
"launchProfiles": [
  {
    "id": "daily",
    "title": "Daily Stack",
    "description": "Core services for a normal work day",
    "sequence": ["archon", "my-app", "my-dashboard"]
  }
]
```

Click a profile in the **Startup** tab to bring up all services in order.

---

## Archon

Archon is treated as core infrastructure. The hub:
- Shows Archon reachability and last heartbeat on the Overview
- Reads Archon context keys for BMAD sprint/epic state
- Reads `workflow:*` heartbeat keys for service health
- Warns in the BMAD gate when sprint or task state is missing

Archon API is expected at `http://127.0.0.1:8181` by default.

---

## Project structure

```
workspace-hub/
├── server/
│   ├── core/
│   │   ├── archonClient.js     # Archon API wrapper
│   │   ├── portCheck.js        # TCP port probe
│   │   ├── processManager.js   # spawn/track/stop project processes
│   │   ├── registry.js         # in-memory project registry + cache
│   │   └── scanner.js          # walks workspace root, normalizes metadata
│   ├── routes/
│   │   ├── actions.js          # open-folder, open-vscode, start, stop, status
│   │   ├── archon.js           # /api/archon/state
│   │   ├── health.js           # /api/health/all, /api/health/:id
│   │   ├── launch.js           # /api/launch/profiles, /api/launch/:profileId
│   │   └── projects.js         # /api/projects, /api/projects/meta
│   └── index.js
├── client/src/
│   ├── pages/
│   │   ├── Overview.jsx
│   │   ├── Projects.jsx
│   │   ├── Services.jsx
│   │   ├── Startup.jsx
│   │   ├── Observability.jsx
│   │   └── Ideas.jsx
│   └── App.jsx
├── config/
│   ├── workspace.manifest.json          # your local config (gitignored)
│   └── workspace.manifest.example.json  # template
├── data/
│   └── registry.cache.json    # auto-generated (gitignored)
└── scripts/
    ├── setup.js               # first-time setup
    └── seed-projects.js       # utility to seed manifest entries
```

---

## API reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/ping` | Health check |
| GET | `/api/projects` | Full project registry |
| GET | `/api/projects/meta` | Counts by kind |
| GET | `/api/health/all` | Port health for all projects |
| GET | `/api/health/:id` | Port health for one project |
| GET | `/api/archon/state` | Archon reachability + BMAD context |
| GET | `/api/launch/profiles` | List launch profiles |
| POST | `/api/launch/:profileId` | Start all services in a profile |
| POST | `/api/actions/:id/start` | Start a project's processes |
| POST | `/api/actions/:id/stop` | Stop a project's processes |
| POST | `/api/actions/:id/status` | Process tracking status |
| POST | `/api/actions/:id/open-folder` | Open project in Finder |
| POST | `/api/actions/:id/open-vscode` | Open project in VS Code |
| POST | `/api/actions/:id/open-url` | Open project URL in browser |

---

## Roadmap

- [ ] Log streaming from launched processes
- [ ] Startup sequencing with port-open gating (wait for dep before next)
- [ ] `.project.json` editor in the UI
- [ ] Dependency graph visualization
- [ ] One-command install script (`curl | bash`)
