Branch proposal: feat/v2-hardening

Scope (major items):
- Auth & rate limiting:
  - Add token-based auth for /api and WS (JWT).
  - Restrict CORS via env configuration and production defaults.
- Persistence:
  - Refactor `JobManager` to persist jobs/artifacts in Redis or SQLite.
  - Add project history endpoints (list/get).
- KiCad automation:
  - Replace placeholders with real kicad-cli flows; add parameterized trace classes.
  - Improve DRC/ERC integration and actionable fix suggestions.
- Frontend:
  - Add placement canvas (drag-drop) and per-component metadata editor.
  - Downloadable artifacts UI and job history.
- Tooling:
  - ESLint/Prettier configs; CI linting; commit hooks.

Notes:
- Keep changes incremental; feature-flag production-only behaviors via env vars.


