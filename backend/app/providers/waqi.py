from __future__ import annotations

from app.core.config import Settings
from app.models.aqi import Location, PollutantReading, SourceType, Station
from app.providers.base import AQIDataProvider, ResilientHttpClient, utc_now
from app.utils_geo import haversine_km


class WAQIProvider(AQIDataProvider):
    name = "WAQI"

    def __init__(self, settings: Settings) -> None:
        self.token = settings.waqi_token
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)

    async def get_nearby_bounds_stations(
        self,
        location: Location,
        radius_deg: float = 0.22,
        max_distance_km: float = 28.0,
    ) -> list[Station]:
        if not self.token:
            return []
        lat, lon = location.latitude, location.longitude
        bounds = f"{lat - radius_deg:.4f},{lon - radius_deg:.4f},{lat + radius_deg:.4f},{lon + radius_deg:.4f}"
        payload = await self.http.get_json(
            "https://api.waqi.info/v2/map/bounds/",
            params={"latlng": bounds, "token": self.token},
        )
        if payload.get("status") != "ok":
            return []

        stations: list[Station] = []
        for row in payload.get("data") or []:
            raw_aqi = str(row.get("aqi", "")).strip()
            if not raw_aqi.isdigit():
                continue
            aqi_val = int(raw_aqi)
            if not 0 <= aqi_val <= 500:
                continue
            try:
                st_lat = float(row["lat"])
                st_lon = float(row["lon"])
            except (KeyError, TypeError, ValueError):
                continue
            dist = round(haversine_km(lat, lon, st_lat, st_lon), 2)
            st_meta = row.get("station") or {}
            stations.append(
                Station(
                    id=str(row.get("uid", f"waqi-{st_lat:.3f}-{st_lon:.3f}")),
                    name=st_meta.get("name") or f"WAQI station ({dist} km)",
                    latitude=st_lat,
                    longitude=st_lon,
                    source=self.name,
                    distance_km=dist,
                    available=True,
                    aqi=aqi_val,
                )
            )

        stations.sort(key=lambda s: s.distance_km if s.distance_km is not None else float("inf"))
        within_city = [s for s in stations if (s.distance_km or 0) <= max_distance_km]
        if len(within_city) >= 2:
            return within_city[:25]
        return [s for s in stations if (s.distance_km or 0) <= 50.0][:10]

    async def get_stations(self, location: Location) -> list[Station]:
        try:
            bounded = await self.get_nearby_bounds_stations(location)
        except Exception:
            bounded = []
        if bounded:
            return bounded
        result = await self.get_location_reading(location)
        return [result["station"]] if result and result.get("station") else []

    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        # WAQI's iaqi fields are provider-native individual indices. They are
        # retained in raw payloads / sub_indices and never treated as CPCB concentrations.
        return []

    async def get_location_reading(self, location: Location) -> dict | None:
        if not self.token:
            return None
        payload = await self.http.get_json(
            f"https://api.waqi.info/feed/geo:{location.latitude};{location.longitude}/",
            params={"token": self.token},
        )
        if payload.get("status") != "ok":
            return None
        data = payload.get("data") or {}
        geo = data.get("city", {}).get("geo") or [location.latitude, location.longitude]
        reported_aqi = int(data["aqi"]) if str(data.get("aqi", "")).isdigit() else None
        station = Station(
            id=str(data.get("idx", "waqi-nearest")),
            name=data.get("city", {}).get("name", "Nearest WAQI station"),
            latitude=float(geo[0]),
            longitude=float(geo[1]),
            source=self.name,
            aqi=reported_aqi,
        )
        iaqi_raw = data.get("iaqi") or {}
        sub_indices: dict[str, int] = {}
        key_map = {"pm25": "pm2_5"}
        for key in ("pm25", "pm10", "no2", "o3", "so2", "co"):
            entry = iaqi_raw.get(key)
            if isinstance(entry, dict) and entry.get("v") is not None:
                try:
                    sub_indices[key_map.get(key, key)] = round(float(entry["v"]))
                except (TypeError, ValueError):
                    pass
        return {
            "source": self.name,
            "source_type": SourceType.MONITORING_STATION,
            "station": station,
            "reported_aqi": reported_aqi,
            "sub_indices": sub_indices,
            "dominant_pollutant": data.get("dominentpol"),
            "standard": "WAQI_SOURCE_REPORTED",
            "observed_at": data.get("time", {}).get("iso") or data.get("time", {}).get("s"),
            "retrieved_at": utc_now(),
            "raw": {"iaqi": iaqi_raw, "dominentpol": data.get("dominentpol")},
        }
