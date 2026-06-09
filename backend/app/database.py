from pathlib import Path

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

pool: ConnectionPool | None = None


def open_pool(database_url: str) -> None:
    global pool
    pool = ConnectionPool(database_url, kwargs={"row_factory": dict_row}, min_size=1, max_size=8)


def close_pool() -> None:
    if pool is not None:
        pool.close()


def get_pool() -> ConnectionPool:
    if pool is None:
        raise RuntimeError("database pool is not initialized")
    return pool


def migrate() -> None:
    migrations_dir = Path(__file__).resolve().parents[1] / "db" / "migrations"
    with get_pool().connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                name TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
            """
        )
        for file in sorted(migrations_dir.glob("*.sql")):
            applied = conn.execute(
                "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE name = %s)",
                (file.name,),
            ).fetchone()["exists"]
            if applied:
                continue
            with conn.transaction():
                conn.execute(file.read_text(encoding="utf-8"))
                conn.execute("INSERT INTO schema_migrations(name) VALUES (%s)", (file.name,))
