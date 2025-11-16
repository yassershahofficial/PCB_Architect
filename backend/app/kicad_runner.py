from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, Any, Tuple
import asyncio

from .ws_manager import ConnectionManager


@dataclass
class PipelineConfig:
    session_id: str
    board_min_mm: Tuple[int, int]
    board_max_mm: Tuple[int, int]
    layers: int


class KiCadPipeline:
    def __init__(self, ws_manager: ConnectionManager) -> None:
        self._ws = ws_manager

    async def _tick(self, session_id: str, name: str, info: Dict[str, Any] | None = None) -> None:
        await self._ws.send_json(session_id, {"type": "stage", "name": name, **(info or {})})
        await asyncio.sleep(0.25)

    async def run(self, cfg: PipelineConfig, spec: Dict[str, Any]) -> None:
        sid = cfg.session_id

        await self._tick(sid, "schematic:start", {"spec": spec})
        # TODO: call scripts/kicad/schematic_gen.py
        await self._tick(sid, "schematic:done")

        await self._tick(sid, "placement:start")
        # TODO: call scripts/kicad/placement.py
        await self._tick(sid, "placement:done")

        await self._tick(sid, "routing:start", {"layers": cfg.layers})
        # TODO: call scripts/kicad/routing.py
        await self._tick(sid, "routing:done")

        await self._tick(sid, "drc:start")
        # TODO: call scripts/kicad/drc.py
        await self._tick(sid, "drc:done")

        await self._tick(sid, "export:start")
        # TODO: call scripts/kicad/export.py
        await self._tick(sid, "export:done", {"artifacts": ["board.kicad_pcb", "gerbers.zip"]})


