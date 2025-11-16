from __future__ import annotations
from typing import Dict, Set, Any
from fastapi import WebSocket
import json


class ConnectionManager:
    def __init__(self) -> None:
        self._sessions: Dict[str, Set[WebSocket]] = {}

    async def connect(self, session_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._sessions.setdefault(session_id, set()).add(websocket)

    async def disconnect(self, session_id: str, websocket: WebSocket) -> None:
        sockets = self._sessions.get(session_id)
        if sockets and websocket in sockets:
            sockets.remove(websocket)
        if sockets and not sockets:
            self._sessions.pop(session_id, None)

    async def send_json(self, session_id: str, data: Any) -> None:
        message = json.dumps(data)
        sockets = self._sessions.get(session_id, set())
        for ws in list(sockets):
            try:
                await ws.send_text(message)
            except Exception:
                await self.disconnect(session_id, ws)


