from contextlib import contextmanager
from pathlib import Path
import os
import psycopg
from psycopg.rows import dict_row

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_URL = "postgresql://postgres:postgres@127.0.0.1:5432/live_logger"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DB_URL)


@contextmanager
def db_session():
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise


def init_db():
    with db_session() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS logs (
                id BIGSERIAL PRIMARY KEY,
                timestamp TEXT NOT NULL,
                level TEXT NOT NULL,
                event_type TEXT NOT NULL,
                message TEXT NOT NULL
            )
            """
        )