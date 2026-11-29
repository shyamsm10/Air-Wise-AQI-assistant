from __future__ import annotations

from functools import lru_cache

from app.core.config import get_settings
from app.providers.groq import GroqLLMProvider
from app.providers.notifications import UnconfiguredNotificationProvider
from app.services.aqi_service import AirQualityService
from app.services.cache_service import cache
from app.services.location_service import LocationService
from app.services.weather_service import WeatherService


class Services:
    def __init__(self) -> None:
        settings = get_settings()
        cache.configure(settings.redis_url)
        self.settings = settings
        self.location = LocationService()
        self.aqi = AirQualityService(settings)
        self.weather = WeatherService(settings)
        self.llm = GroqLLMProvider(settings)
        self.notifications = UnconfiguredNotificationProvider()


@lru_cache
def get_services() -> Services:
    return Services()
