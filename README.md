IoT-PCB-Gen (v1)
=================

Simple web app that turns conversational requirements (NLP) into a 2‑layer PCB for student‑level IoT projects (Arduino/ESP32/RPi breakouts, sensors, motor drivers, displays).

Project Brief
-------------
- Boards: rectangular; auto‑sizing between ~60x40 mm (min) and ~120x80 mm (max) by default
- Inputs: chat only (no uploads in v1)
- Backend: runs KiCad automation inside a Docker container
- Frontend: left sidebar chatbot, right panel live stage preview + logs
- Communication: WebSockets for real‑time progress
- LLM: lightweight local model (pluggable integration)
- Deliverables: repo scaffold, cursor.json, KiCad Dockerfile, backend websocket endpoints, frontend scaffold, KiCad Python scripts (schematic → placement → routing → DRC → export), test stubs, docs

Monorepo Layout
---------------
- `backend/`: FastAPI server with WebSockets and pluggable LLM abstraction
- `frontend/`: Vite + React web app (chat sidebar, live preview/logs)
- `scripts/kicad/`: KiCad Python automation stages (placeholders)
- `docker/kicad/`: Dockerfile for KiCad automation
- `tests/`: Test stubs (backend + frontend placeholders)
- `cursor.json`: Cursor configuration

How to Run (placeholder)
------------------------
1) Prereqs:
   - Docker Desktop (Windows/macOS) or Docker Engine (Linux)
   - Node.js 18+ and pnpm or npm
   - Python 3.11+ (for local dev of backend if running outside Docker)

2) Build KiCad runner image (placeholder):
   - `docker build -t iot-pcb-gen:kicad docker/kicad`

3) Start backend (dev):
   - `cd backend`
   - `pip install -r requirements.txt`
   - `uvicorn app.main:app --reload --port 8000`

4) Start frontend (dev):
   - `cd frontend`
   - `pnpm install` (or `npm install`)
   - `pnpm dev` (or `npm run dev`)

5) Open the app:
   - Visit http://localhost:5173 (or the port printed by the dev server)

6) Generate:
   - Start a chat in the left sidebar with your requirements (e.g., “ESP32 with DHT22 and OLED; USB‑C power; size like a credit‑card”), then click Generate. Watch logs in the right panel. A WebSocket will stream stage updates.

Notes
-----
- v1 uses placeholder KiCad scripts and mocked steps; replace with real KiCad calls incrementally.
- LLM is pluggable; wire in your local lightweight model via the provider interface in `backend/app/llm`.
- For Windows (PowerShell), ensure long paths are enabled if needed and that Docker Desktop has sufficient resources.

Additional Scaffold (Node/Express Backend)
-----------------------------------------
- Alternate backend scaffold added under `backend/src/` (TypeScript) with:
  - `app.ts`: Express + WebSocket server skeleton
  - `routes.ts`: REST routes (`/health`, `/generate`)
  - `pcbPipeline/`: pipeline orchestrator stubs
    - `index.ts`, `jobManager.ts`, `kicadRunner.ts`, `scripts/`
- Root `Dockerfile` is a placeholder pointing to `backend/docker/kicad.Dockerfile`.
- New docs in `/docs`: `TASKS.md`, `ARCHITECTURE.md`.

BOM Preview CLI (dev)
---------------------
- From `backend/`:
  - `npm run bom:preview` (uses a default sample input)
  - Or pass your own prompt: `node --loader ts-node/esm src/parts/cli.ts "Arduino Nano with ILI9341 and KY-023 joystick; USB-C 3.3V"`
- Outputs suggested BOM with supplier-neutral IDs, footprints, replacements, and follow-up questions.

Local Dev Convenience
---------------------
- Make-like target (manual):
  - Start backend: `cd backend && npm ci && npm run dev`
  - Start frontend: `cd frontend && npm ci && npm run dev`
  - Build KiCad runner (local, optional): `docker build -f backend/docker/kicad.Dockerfile -t iot-pcb-gen:kicad .`
  - Run scripts smoke test: `bash tests/scripts/smoke.sh`

CI
--
- GitHub Actions workflow `ci.yml`:
  - Installs deps for backend and frontend
  - Runs backend Jest tests and frontend Vitest tests
  - Runs scripts smoke tests (no heavy KiCad builds)
  - Skips heavy image builds; only smoke builds/logs



