from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import json
from typing import Any

from app.models.aqi import CacheMetadata


@dataclass
class _CacheEntry:
    value: Any
    cached_at: datetime
    expires_at: datetime


class InMemoryCache:
    """Async, stampede-safe development cache. Replace with Redis in deployment."""
    def __init__(self) -> None:
        self._values: dict[str, _CacheEntry] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    async def get_or_load(self, key: str, ttl_seconds: int, loader, force: bool = False, **_) -> tuple[Any, CacheMetadata]:
        now = datetime.now(timezone.utc)
        entry = self._values.get(key)
        if not force and entry and entry.expires_at > now:
            return entry.value, CacheMetadata(hit=True, cached_at=entry.cached_at, expires_at=entry.expires_at)
        lock = self._locks.setdefault(key, asyncio.Lock())
        async with lock:
            now = datetime.now(timezone.utc)
            entry = self._values.get(key)
            if not force and entry and entry.expires_at > now:
                return entry.value, CacheMetadata(hit=True, cached_at=entry.cached_at, expires_at=entry.expires_at)
            value = await loader()
            expires_at = now + timedelta(seconds=ttl_seconds)
            self._values[key] = _CacheEntry(value, now, expires_at)
            return value, CacheMetadata(hit=False, cached_at=now, expires_at=expires_at)


class RedisCache:
    """JSON Redis cache used in production when REDIS_URL is configured."""
    def __init__(self, redis_url: str) -> None:
        import redis.asyncio as redis
        self.client = redis.from_url(redis_url, decode_responses=True)
        self._locks: dict[str, asyncio.Lock] = {}

    async def get_or_load(self, key: str, ttl_seconds: int, loader, force: bool = False, encode=None, decode=None) -> tuple[Any, CacheMetadata]:
        now = datetime.now(timezone.utc)
        if not force:
            raw = await self.client.get(key)
            if raw:
                item = json.loads(raw)
                expires_at = datetime.fromisoformat(item["expires_at"])
                if expires_at > now:
                    value = item["value"]
                    return (decode(value) if decode else value), CacheMetadata(hit=True, cached_at=datetime.fromisoformat(item["cached_at"]), expires_at=expires_at)
        lock = self._locks.setdefault(key, asyncio.Lock())
        async with lock:
            value = await loader()
            expires_at = now + timedelta(seconds=ttl_seconds)
            serializable = encode(value) if encode else value
            await self.client.set(key, json.dumps({"value": serializable, "cached_at": now.isoformat(), "expires_at": expires_at.isoformat()}), ex=ttl_seconds)
            return value, CacheMetadata(hit=False, cached_at=now, expires_at=expires_at)


class CacheService:
    def __init__(self) -> None:
        self.backend: InMemoryCache | RedisCache = InMemoryCache()
        self._configured_url = ""

    def configure(self, redis_url: str) -> None:
        if redis_url == self._configured_url:
            return
        self._configured_url = redis_url
        if redis_url:
            try:
                self.backend = RedisCache(redis_url)
            except ImportError:
                self.backend = InMemoryCache()

    async def get_or_load(self, *args, **kwargs):
        return await self.backend.get_or_load(*args, **kwargs)


cache = CacheService()
