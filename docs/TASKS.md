# TASKS (v1)

- Chat-driven input only (no uploads)
- 2-layer PCB default (top: signals/components, bottom: power/ground)
- Auto-size rectangular board (60x40 mm min, 120x80 mm max)
- WebSockets for progress streaming
- KiCad automation runs inside Docker
- Student-friendly component library focus
- Unit tests for critical scripts
- Document each pipeline stage

---

# V2 Priorities (Proposed)

1) Mechanical board outlines and constraints
   - Arbitrary outlines (rounded rectangles, handheld curves)
   - Mounting holes, USB cutouts, button apertures
   - Export DXF/SVG of mechanical layer

2) Drag‑and‑drop placement (frontend)
   - Interactive placement canvas with snap/grid
   - Regenerate routing with preserved manual placement hints
   - Per‑component keepouts and orientation locks

3) Parts DB integration
   - Centralized parts metadata (supplier‑neutral IDs → footprints, symbols)
   - Parametric search and alternates (replacements)
   - Cache library locally; sync job artifacts with selected parts

4) Real LLM hookup
   - Plug local model (ollama/llama.cpp) via `LLMAdapter`
   - Prompt/response templates; schema‑validated extraction
   - Active follow‑ups (multi‑turn): clarify power, MCU, display, size

5) Project history & persistence
   - Save job specs, artifacts, and logs
   - Re‑open a project and regenerate a single stage
   - Export/import .zip with `spec.json` + `placement.json`

6) Verification improvements
   - Real pcbnew autorouter policies and trace classes
   - DRC/ERC integration with actionable suggestions
   - Power integrity quick checks (trace widths, pours)


