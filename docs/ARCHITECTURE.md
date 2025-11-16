# Architecture Overview

## Frontend
- React app with left chat panel and right preview/logs panels.
- Opens a WebSocket to backend to receive stage updates and logs.
- POST `/generate` to kick off the pipeline; backend returns `sessionId`.

## Backend (Node/Express)
- Express REST endpoints (`/health`, `/generate`).
- WebSocket server at `/ws?sessionId=...` for real-time streaming.
- Pipeline orchestrator (`pcbPipeline/`) with:
  - `jobManager.ts`: utility for async orchestration.
  - `kicadRunner.ts`: placeholder for Dockerized KiCad steps.
  - `index.ts`: ties stages together (nlp → schematic → placement → routing → drc → export).

## KiCad Automation (Dockerized)
- Keep all KiCad operations encapsulated in Docker.
- Later: invoke container with mounted workdir and run Python scripts per stage.

## Notes
- Board defaults: 2 layers; rectangular; auto-size within 60x40 to 120x80 mm.
- LLM integration: pluggable; replace NLP step with local model.

## System Diagram

```
[ React Frontend ]
  - ChatPanel (LLM prompts, follow-up chips)
  - PreviewPanel (SVG, artifacts)
  - StageLog (timestamped events)
         |  REST: POST /api/v1/generate (returns jobId)
         |  REST: GET  /api/v1/job/:id   (status)
         |  WS:   /ws/jobs?sessionId=<jobId>
         v
[ Backend (Express + WS) ]
  - JobManager (queue, status, artifacts)
  - KiCadRunner (Docker orchestration)
  - LLMAdapter (pluggable intent parsing)
         |
         |  docker run -v work:/work iot-pcb-gen:kicad <stage>
         v
[ KiCad Docker Runner ]
  - 01_generate_schematic.py -> netlist.json, schematic.svg
  - 02_place_and_size.py     -> placement.json, placement.svg
  - 03_route_and_power.py    -> routed_pcb.kicad_pcb, routing_preview.svg
  - 04_verify_and_export.py  -> verification_report, gerbers/, artifacts.zip
```

## LLMAdapter Abstraction
- Interface: `LLMAdapter.parseIntent(chatTranscript) -> DesignSpec`
- Current: `LocalMockAdapter` performs deterministic regex extraction and provides candidate suggestions + followUpQuestions.
- Replace by providing a new implementation (e.g., `ollamaAdapter.ts`) and injecting prior to `nlp` stage to write `spec.json`.

## Pipeline Stages & Artifacts
- nlp: produce `spec.json` used by downstream scripts.
- schematic: outputs `netlist.json`, `schematic.svg`.
- placement: outputs `placement.json`, `placement.svg` (auto-size within 60x40..120x80 mm, keepout 3mm).
- routing: outputs `routed_pcb.kicad_pcb`, `routing_preview.svg` (two-layer policy, bottom plane).
- drc: stage-level checks (warnings/errors surfaced to WS).
- export: outputs `preview_top.svg`, `preview_bottom.svg`, `combined_preview.pdf.txt`, `board.step.txt`, `gerbers/`, `<jobId>_export_artifacts.zip`.

## Developer Onboarding
- Build KiCad runner (optional local):  
  `docker build -f backend/docker/kicad.Dockerfile -t iot-pcb-gen:kicad .`
- Run dev services:
  - Backend: `cd backend && npm ci && npm run dev`
  - Frontend: `cd frontend && npm ci && npm run dev` (open http://localhost:5173)
- Run a mock job (no heavy KiCad):
  - `bash tests/scripts/smoke.sh` (generates netlist/placement/routing/export placeholders)
- Replace mock LLM:
  - Implement `LLMAdapter` in `backend/src/llm/yourAdapter.ts`
  - Inject in backend startup/pipeline before `nlp` stage to write `spec.json`
  - Keep schema-first extraction; populate `followUpQuestions` for missing details


