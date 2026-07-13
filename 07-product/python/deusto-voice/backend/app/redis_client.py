import asyncio
import redis.asyncio as redis_asyncio

from app.config import REDIS_URL

redis_client: "redis_asyncio.Redis | None" = None


async def connect_redis(retries: int = 20, delay: float = 1.5) -> None:
    global redis_client
    for attempt in range(retries):
        try:
            client = redis_asyncio.from_url(REDIS_URL, decode_responses=True)
            await client.ping()
            redis_client = client
            print("[redis] connected")
            return
        except Exception:
            print(f"[redis] not ready yet ({attempt + 1}/{retries})...")
            await asyncio.sleep(delay)
    raise RuntimeError("Could not connect to redis after retries")


async def disconnect_redis() -> None:
    if redis_client is not None:
        await redis_client.close()


def get_redis() -> "redis_asyncio.Redis":
    if redis_client is None:
        raise RuntimeError("Redis client not initialised")
    return redis_client
