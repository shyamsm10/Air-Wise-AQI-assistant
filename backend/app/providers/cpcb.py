from __future__ import annotations

from datetime import datetime
from typing import Any

from app.core.config import Settings
from app.core.exceptions import ProviderUnavailable
from app.models.aqi import Location, PollutantReading, SourceType, Station
from app.providers.base import AQIDataProvider, ResilientHttpClient, utc_now


class CPCBProvider(AQIDataProvider):
    """Adapter for an authorized CPCB data integration.

    CPCB does not publish a stable anonymous public JSON contract suitable for
    production use. This adapter is deliberately enabled only when a legitimate
    integration URL and credential are configured. It expects normalized station
    records from that authorized integration; it never scrapes dashboard HTML.
    """
    name = "CPCB"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)

    @property
    def enabled(self) -> bool:
        return bool(self.settings.cpcb_api_base_url and self.settings.cpcb_api_token)

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.settings.cpcb_api_token}", "Accept": "application/json"}

    async def get_stations(self, location: Location) -> list[Station]:
        if not self.enabled:
            return []
        payload = await self.http.get_json(f"{self.settings.cpcb_api_base_url}/stations", headers=self._headers(), params={"latitude": location.latitude, "longitude": location.longitude})
        return [Station(id=str(item["id"]), name=item["name"], latitude=float(item["latitude"]), longitude=float(item["longitude"]), source=self.name, available=bool(item.get("available", True))) for item in payload.get("stations", [])]

    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        if not self.enabled:
            return []
        payload = await self.http.get_json(f"{self.settings.cpcb_api_base_url}/stations/{station.id}/readings", headers=self._headers())
        retrieved = utc_now()
        readings: list[PollutantReading] = []
        for item in payload.get("readings", []):
            observed = datetime.fromisoformat(item["observed_at"].replace("Z", "+00:00")) if item.get("observed_at") else None
            readings.append(PollutantReading(pollutant=item["pollutant"].lower(), concentration=item.get("concentration"), unit=item.get("unit", ""), observed_at=observed, retrieved_at=retrieved, averaging_period=item.get("averaging_period"), source=self.name, source_type=SourceType.MONITORING_STATION, station_id=station.id, station_name=station.name, aqi_standard="INDIA_CPCB"))
        return readings

    async def get_location_reading(self, location: Location) -> dict[str, Any] | None:
        if not self.enabled:
            return None
        stations = await self.get_stations(location)
        return {"stations": stations}
