from typing import AsyncGenerator, Optional
import asyncio
import json
import uuid

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from .ws_manager import ConnectionManager
from .llm.provider import LLMProvider, LocalStubLLM
from .kicad_runner import KiCadPipeline, PipelineConfig


app = FastAPI(title="IoT-PCB-Gen API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ws_manager = ConnectionManager()
llm: LLMProvider = LocalStubLLM()


@app.get("/health")
async def health() -> JSONResponse:
    return JSONResponse({"status": "ok"})


@app.websocket("/ws/session/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str) -> None:
    await ws_manager.connect(session_id, websocket)
    try:
        await ws_manager.send_json(session_id, {"type": "welcome", "sessionId": session_id})
        while True:
            _ = await websocket.receive_text()
            # This echo keeps the socket alive; control flows from REST /generate
            await ws_manager.send_json(session_id, {"type": "ping"})
    except WebSocketDisconnect:
        await ws_manager.disconnect(session_id, websocket)


@app.post("/generate")
async def generate(payload: dict) -> JSONResponse:
    """
    Body:
    {
      "sessionId": "optional string",
      "prompt": "conversational requirements"
    }
    """
    session_id: str = payload.get("sessionId") or str(uuid.uuid4())
    prompt: str = payload.get("prompt", "")

    # Step 1: Use LLM to parse requirements -> structured spec (mocked)
    await ws_manager.send_json(session_id, {"type": "stage", "name": "nlp:start"})
    spec = await llm.parse_requirements(prompt)
    await ws_manager.send_json(session_id, {"type": "stage", "name": "nlp:done", "spec": spec})

    # Step 2: Run KiCad pipeline (mocked stages with progress)
    pipeline = KiCadPipeline(ws_manager=ws_manager)
    cfg = PipelineConfig(
        session_id=session_id,
        board_min_mm=(60, 40),
        board_max_mm=(120, 80),
        layers=2,
    )
    await pipeline.run(cfg, spec)

    return JSONResponse({"ok": True, "sessionId": session_id})


