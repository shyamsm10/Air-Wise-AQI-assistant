from __future__ import annotations

from app.core.config import Settings
from app.models.aqi import Location
from app.providers.base import ResilientHttpClient, WeatherProvider


class OpenWeatherProvider(WeatherProvider):
    """Optional weather-only provider; it never supplies an Indian AQI value."""

    name = "OpenWeatherMap"

    def __init__(self, settings: Settings) -> None:
        self.key = settings.openweather_api_key
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)

    @property
    def enabled(self) -> bool:
        return bool(self.key)

    async def current(self, location: Location) -> dict | None:
        if not self.enabled:
            return None
        data = await self.http.get_json(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"lat": location.latitude, "lon": location.longitude, "appid": self.key, "units": "metric"},
        )
        return {
            "city": location.city,
            "temperature": round(data["main"]["temp"]),
            "feels_like": round(data["main"]["feels_like"]),
            "humidity": data["main"]["humidity"],
            "wind_speed": round(data.get("wind", {}).get("speed", 0) * 3.6),
            "wind_deg": int(data.get("wind", {}).get("deg", 0)),
            "condition": (data.get("weather") or [{}])[0].get("main", "Clear"),
            "source": self.name,
            "observed_at": data.get("dt"),
        }
