"""OpenAQ v3 monitoring-station adapter (CPCB reference nodes and community LCS monitors)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.calculations.us_aqi import calculate_us_aqi
from app.core.config import Settings
from app.models.aqi import Location, PollutantReading, SourceType, Station
from app.providers.base import AQIDataProvider, ResilientHttpClient, utc_now
from app.utils_geo import haversine_km

_PARAM_ALIASES = {
    "pm25": "pm2_5",
    "pm2.5": "pm2_5",
    "pm2_5": "pm2_5",
    "pm10": "pm10",
    "no2": "no2",
    "so2": "so2",
    "o3": "o3",
    "co": "co",
}


class OpenAQProvider(AQIDataProvider):
    """Adapter for OpenAQ v3 API aggregating official CPCB and participating community monitors."""

    name = "OpenAQ"

    def __init__(self, settings: Settings) -> None:
        self.api_key = settings.openaq_api_key
        self.max_age_minutes = settings.station_max_age_minutes
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)
        self._sensor_meta: dict[str, dict[int, tuple[str, str]]] = {}

    @property
    def enabled(self) -> bool:
        return bool(self.api_key)

    def _headers(self) -> dict[str, str]:
        return {"X-API-Key": self.api_key, "Accept": "application/json"}

    async def _query_locations(self, lat: float, lon: float, radius_m: int) -> list[dict[str, Any]]:
        payload = await self.http.get_json(
            "https://api.openaq.org/v3/locations",
            headers=self._headers(),
            params={"coordinates": f"{lat:.5f},{lon:.5f}", "radius": radius_m, "limit": 10},
        )
        return payload.get("results") or []

    async def get_stations(self, location: Location) -> list[Station]:
        """Discover nearby OpenAQ v3 locations within 12 km (expanding to 25 km if sparse)."""
        if not self.enabled:
            return []
        rows = await self._query_locations(location.latitude, location.longitude, 12000)
        if len(rows) < 2:
            wider = await self._query_locations(location.latitude, location.longitude, 25000)
            if wider:
                rows = wider

        stations: list[Station] = []
        for row in rows:
            coords = row.get("coordinates") or {}
            try:
                st_lat = float(coords["latitude"])
                st_lon = float(coords["longitude"])
                loc_id = str(row["id"])
            except (KeyError, TypeError, ValueError):
                continue

            sensor_map: dict[int, tuple[str, str]] = {}
            for sensor in row.get("sensors") or []:
                sid = sensor.get("id")
                param = sensor.get("parameter") or {}
                pname = _PARAM_ALIASES.get(str(param.get("name", "")).lower())
                if sid is not None and pname:
                    sensor_map[int(sid)] = (pname, str(param.get("units", "ug/m3")))
            if sensor_map:
                self._sensor_meta[loc_id] = sensor_map

            dist = round(haversine_km(location.latitude, location.longitude, st_lat, st_lon), 2)
            label = row.get("locality") or row.get("name") or f"OpenAQ Station {loc_id}"
            if row.get("name") and row.get("locality") and row["locality"].lower() not in row["name"].lower():
                label = f"{row['name']} ({row['locality']})"
            stations.append(
                Station(
                    id=loc_id,
                    name=label,
                    latitude=st_lat,
                    longitude=st_lon,
                    source=self.name,
                    distance_km=dist,
                    available=True,
                )
            )
        stations.sort(key=lambda s: s.distance_km if s.distance_km is not None else float("inf"))
        return stations

    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        """Fetch latest pollutant concentrations for an OpenAQ v3 station."""
        if not self.enabled:
            return []
        payload = await self.http.get_json(
            f"https://api.openaq.org/v3/locations/{station.id}/latest",
            headers=self._headers(),
        )
        retrieved = utc_now()
        sensor_lookup = self._sensor_meta.get(station.id, {})
        readings: list[PollutantReading] = []

        for item in payload.get("results") or []:
            val = item.get("value")
            if val is None or float(val) < 0:
                continue
            param = item.get("parameter") or {}
            pname = _PARAM_ALIASES.get(str(param.get("name", "")).lower())
            unit = str(param.get("units", "ug/m3"))
            if not pname and item.get("sensorsId") is not None:
                mapped = sensor_lookup.get(int(item["sensorsId"]))
                if mapped:
                    pname, unit = mapped
            if not pname:
                continue

            dt_meta = item.get("datetime") or {}
            raw_utc = dt_meta.get("utc")
            observed = None
            if raw_utc:
                try:
                    observed = datetime.fromisoformat(str(raw_utc).replace("Z", "+00:00"))
                except ValueError:
                    observed = None

            clean_unit = "ug/m3" if "g/m" in unit.lower() or "µ" in unit else unit
            readings.append(
                PollutantReading(
                    pollutant=pname,
                    concentration=round(float(val), 2),
                    unit=clean_unit,
                    observed_at=observed,
                    retrieved_at=retrieved,
                    averaging_period="latest",
                    source=self.name,
                    source_type=SourceType.MONITORING_STATION,
                    station_id=station.id,
                    station_name=station.name,
                    aqi_standard="US_EPA_AQI_2024",
                )
            )
        return readings

    async def get_location_reading(self, location: Location) -> dict[str, Any] | None:
        """Return nearest fresh OpenAQ station reading with calculated PM US AQI sub-indices."""
        if not self.enabled:
            return None
        stations = await self.get_stations(location)
        now = datetime.now(timezone.utc)
        for station in stations[:4]:
            readings = await self.get_station_readings(station)
            if not readings:
                continue
            observed_dates = [r.observed_at for r in readings if r.observed_at is not None]
            latest_obs = max(observed_dates) if observed_dates else None
            if latest_obs and (now - latest_obs).total_seconds() > max(self.max_age_minutes, 180) * 60:
                continue

            concs = {r.pollutant: float(r.concentration) for r in readings if r.concentration is not None}
            aqi_val, dominant, sub_indices = calculate_us_aqi(concs)
            if aqi_val is None:
                continue
            return {
                "source": self.name,
                "station": station.model_copy(update={"aqi": aqi_val}),
                "reported_aqi": aqi_val,
                "dominant_pollutant": dominant,
                "sub_indices": sub_indices,
                "pollutants": readings,
                "observed_at": latest_obs,
                "retrieved_at": utc_now(),
            }
        return None
