from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.controllers.log_controller import router as log_router
from app.controllers.ws_controller import ws_manager
from app.db import init_db
from app.models.log_model import create_log

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
VIEW_PATH = BASE_DIR / "views" / "index.html"


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(title="Dispatch Monitor", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(log_router)


@app.get("/")
async def index():
    return FileResponse(VIEW_PATH)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    connected = create_log("INFO", "websocket", "Client connected to WebSocket stream")
    await ws_manager.broadcast_log(connected.to_dict())

    try:
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
        left = create_log("WARNING", "websocket", "Client disconnected from WebSocket stream")
        await ws_manager.broadcast_log(left.to_dict())