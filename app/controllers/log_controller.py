from fastapi import APIRouter, Query, status
from pydantic import BaseModel, Field

from app.controllers.ws_controller import ws_manager
from app.models.log_model import create_log, get_recent_logs

router = APIRouter(prefix="/api", tags=["logs"])


class TelemetryEventIn(BaseModel):
    level: str = Field(default="INFO", max_length=20)
    event_type: str = Field(default="dispatch", max_length=64)
    route: str = Field(default="all", max_length=16)
    message: str = Field(default="Событие маршрута", min_length=1, max_length=500)


@router.get("/logs")
async def list_logs(limit: int = Query(default=50, ge=1, le=500)):
    return {"items": get_recent_logs(limit=limit)}


@router.post("/events", status_code=status.HTTP_201_CREATED)
async def push_event(payload: TelemetryEventIn):
    route = payload.route.strip() or "all"
    entry = create_log(
        level=payload.level,
        event_type=payload.event_type,
        message=f"[маршрут {route}] {payload.message.strip()}",
    )
    log_dict = entry.to_dict()
    await ws_manager.broadcast_log(log_dict)
    return {"status": "ok", "log": log_dict}