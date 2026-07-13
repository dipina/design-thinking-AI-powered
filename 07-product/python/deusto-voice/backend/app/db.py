import asyncio
import asyncpg

from app.config import DATABASE_URL

pool: asyncpg.Pool | None = None


async def connect_db(retries: int = 20, delay: float = 1.5) -> None:
    global pool
    for attempt in range(retries):
        try:
            pool = await asyncpg.create_pool(dsn=DATABASE_URL, min_size=2, max_size=10)
            print("[db] connected")
            return
        except Exception:
            print(f"[db] not ready yet ({attempt + 1}/{retries})...")
            await asyncio.sleep(delay)
    raise RuntimeError("Could not connect to database after retries")


async def disconnect_db() -> None:
    if pool is not None:
        await pool.close()


def get_pool() -> asyncpg.Pool:
    if pool is None:
        raise RuntimeError("Database pool not initialised")
    return pool
