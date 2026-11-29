from __future__ import annotations

from app.core.config import Settings
from app.providers.base import ResilientHttpClient
from app.providers.openweather import OpenWeatherProvider
from app.services.cache_service import cache
from app.models.aqi import Location


class WeatherService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.http = ResilientHttpClient("Open-Meteo", settings.request_timeout_seconds)
        self.openweather = OpenWeatherProvider(settings)

    async def current(self, location: Location, force: bool = False) -> tuple[dict, object]:
        key = f"weather:{location.latitude:.4f}:{location.longitude:.4f}"
        return await cache.get_or_load(key, self.settings.cache_weather_seconds, lambda: self._load(location), force)

    async def _load(self, location: Location) -> dict:
        try:
            supplementary = await self.openweather.current(location)
            if supplementary:
                return supplementary
        except Exception:
            # Weather remains available through Open-Meteo when the optional
            # provider fails or is rate limited.
            pass
        data = await self.http.get_json("https://api.open-meteo.com/v1/forecast", params={"latitude": location.latitude, "longitude": location.longitude, "current": "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code", "timezone": "auto"})
        current = data.get("current") or {}
        return {"city": location.city, "temperature": round(current.get("temperature_2m") or 0), "feels_like": round(current.get("apparent_temperature") or 0), "humidity": current.get("relative_humidity_2m") or 0, "wind_speed": round(current.get("wind_speed_10m") or 0), "wind_deg": round(current.get("wind_direction_10m") or 0), "condition": _condition(current.get("weather_code")), "source": "Open-Meteo", "observed_at": current.get("time")}


def _condition(code: int | None) -> str:
    if code is None or code <= 1: return "Clear"
    if code <= 3: return "Cloudy"
    if code <= 49: return "Mist"
    if code <= 67: return "Rain"
    return "Showers"
