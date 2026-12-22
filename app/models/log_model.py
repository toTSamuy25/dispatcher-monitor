from dataclasses import asdict, dataclass
from datetime import datetime, timezone

from app.db import db_session

LEVELS = {"INFO", "WARNING", "ERROR"}


@dataclass
class LogEntry:
    id: int
    timestamp: str
    level: str
    event_type: str
    message: str

    def to_dict(self):
        return asdict(self)


def create_log(level, event_type, message):
    lvl = level.strip().upper()
    if lvl not in LEVELS:
        lvl = "INFO"

    ts = datetime.now(timezone.utc).isoformat(timespec="seconds")
    kind = event_type.strip() or "dispatch"
    text = message.strip() or "Событие маршрута"

    with db_session() as conn:
        row = conn.execute(
            """
            INSERT INTO logs (timestamp, level, event_type, message)
            VALUES (%s, %s, %s, %s)
            RETURNING id
            """,
            (ts, lvl, kind, text),
        ).fetchone()
        row_id = int(row["id"])

    return LogEntry(id=row_id, timestamp=ts, level=lvl, event_type=kind, message=text)


def get_recent_logs(limit=50):
    safe_limit = max(1, min(limit, 500))
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, timestamp, level, event_type, message
            FROM logs
            ORDER BY id DESC
            LIMIT %s
            """,
            (safe_limit,),
        ).fetchall()

    return [dict(row) for row in reversed(rows)]