from __future__ import annotations

from app.core.config import Settings
from app.models.aqi import Location, PollutantReading, SourceType, Station
from app.providers.base import AQIDataProvider, ResilientHttpClient, utc_now


class OpenMeteoProvider(AQIDataProvider):
    name = "Open-Meteo"

    def __init__(self, settings: Settings) -> None:
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)

    async def get_stations(self, location: Location) -> list[Station]:
        return []

    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        return []

    async def get_location_reading(self, location: Location) -> dict | None:
        payload = await self.http.get_json("https://air-quality-api.open-meteo.com/v1/air-quality", params={"latitude": location.latitude, "longitude": location.longitude, "current": "us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide", "timezone": "auto"})
        current = payload.get("current") or {}
        units = {"pm2_5": "ug/m3", "pm10": "ug/m3", "nitrogen_dioxide": "ug/m3", "sulphur_dioxide": "ug/m3", "ozone": "ug/m3", "carbon_monoxide": "ug/m3"}
        mapping = {"nitrogen_dioxide": "no2", "sulphur_dioxide": "so2", "carbon_monoxide": "co"}
        retrieved = utc_now()
        readings = [PollutantReading(pollutant=mapping.get(key, key), concentration=value, unit=units[key], observed_at=None, retrieved_at=retrieved, averaging_period="model_current", source=self.name, source_type=SourceType.MODEL_ESTIMATE, aqi_standard="OPEN_METEO_MODEL") for key, value in current.items() if key in units and value is not None]
        return {"source": self.name, "source_type": SourceType.MODEL_ESTIMATE, "reported_aqi": round(current["us_aqi"]) if current.get("us_aqi") is not None else None, "standard": "US_EPA_AQI_MODEL", "observed_at": current.get("time"), "retrieved_at": retrieved, "pollutants": readings}

    async def get_forecast(self, location: Location) -> dict:
        payload = await self.http.get_json("https://air-quality-api.open-meteo.com/v1/air-quality", params={"latitude": location.latitude, "longitude": location.longitude, "hourly": "us_aqi,pm2_5,pm10", "forecast_days": 3, "timezone": "auto"})
        return {"source": self.name, "type": "model_estimate", "standard": "US_EPA_AQI_MODEL", "available": True, "hourly": payload.get("hourly", {})}
