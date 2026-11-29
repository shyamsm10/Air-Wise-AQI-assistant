from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from datetime import datetime, timezone
import logging
import random
from typing import Any

import httpx

from app.core.exceptions import ProviderUnavailable
from app.models.aqi import Location, PollutantReading, Station

logger = logging.getLogger(__name__)


class ResilientHttpClient:
    """Timeout, bounded retry, and a small circuit breaker for one provider."""

    def __init__(self, name: str, timeout_seconds: float = 12.0) -> None:
        self.name, self.timeout_seconds = name, timeout_seconds
        self._failures = 0
        self._open_until = 0.0

    async def get_json(
        self,
        url: str,
        *,
        headers: dict[str, str] | None = None,
        params: dict[str, Any] | None = None,
    ) -> Any:
        loop = asyncio.get_running_loop()
        if loop.time() < self._open_until:
            raise ProviderUnavailable(f"{self.name} circuit is temporarily open")
        for attempt in range(3):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds, headers=headers) as client:
                    response = await client.get(url, params=params)
                    response.raise_for_status()
                    self._failures = 0
                    return response.json()
            except (httpx.HTTPError, ValueError) as error:
                if attempt == 2:
                    self._failures += 1
                    if self._failures >= 3:
                        self._open_until = loop.time() + 60
                    logger.warning("provider_request_failed provider=%s error=%s", self.name, type(error).__name__)
                    raise ProviderUnavailable(f"{self.name} is unavailable") from error
                await asyncio.sleep((0.25 * (2 ** attempt)) + random.uniform(0, 0.1))


class AQIDataProvider(ABC):
    name: str

    @abstractmethod
    async def get_stations(self, location: Location) -> list[Station]:
        raise NotImplementedError

    @abstractmethod
    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        raise NotImplementedError

    @abstractmethod
    async def get_location_reading(self, location: Location) -> dict[str, Any] | None:
        """Return source-native reading data and provenance, or None."""
        raise NotImplementedError


class WeatherProvider(ABC):
    name: str

    @property
    @abstractmethod
    def enabled(self) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def current(self, location: Location) -> dict[str, Any] | None:
        raise NotImplementedError


class LLMProvider(ABC):
    name: str

    @property
    @abstractmethod
    def enabled(self) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def answer(
        self,
        context: dict[str, Any],
        question: str,
        fallback: str,
        *,
        system_prompt: str | None = None,
    ) -> tuple[str, str]:
        raise NotImplementedError


class NotificationProvider(ABC):
    name: str

    @property
    @abstractmethod
    def enabled(self) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def send_alert(self, recipient: str, subject: str, body: str) -> dict[str, Any]:
        raise NotImplementedError


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
