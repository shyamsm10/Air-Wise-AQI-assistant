from __future__ import annotations

from app.core.config import Settings
from app.models.aqi import Location, PollutantReading, SourceType, Station
from app.providers.base import AQIDataProvider, ResilientHttpClient, utc_now
from app.utils_geo import haversine_km


class WAQIProvider(AQIDataProvider):
    """Supplementary monitoring-station adapter using WAQI geo, bounds, and keyword endpoints."""

    name = "WAQI"

    def __init__(self, settings: Settings) -> None:
        self.token = settings.waqi_token
        self.http = ResilientHttpClient(self.name, settings.request_timeout_seconds)

    async def _query_bounds(
        self,
        lat: float,
        lon: float,
        radius_deg: float,
    ) -> list[Station]:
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
        return stations

    async def get_nearby_bounds_stations(
        self,
        location: Location,
        radius_deg: float = 0.22,
        max_distance_km: float = 28.0,
    ) -> list[Station]:
        """Return active WAQI stations, widening the search radius if the district has <2 local stations."""
        if not self.token:
            return []
        lat, lon = location.latitude, location.longitude

        local_candidates = await self._query_bounds(lat, lon, radius_deg)
        within_city = [s for s in local_candidates if (s.distance_km or 0) <= max_distance_km]
        if len(within_city) >= 2:
            return within_city[:25]

        # Expand search regionally so smaller districts still locate nearest active centers
        for wider_deg in (1.1, 2.2):
            if wider_deg <= radius_deg:
                continue
            wider = await self._query_bounds(lat, lon, wider_deg)
            if wider:
                return wider[:10]

        return local_candidates[:10]

    async def search_city_stations(self, location: Location) -> list[Station]:
        """Search WAQI by city name to surface any in-city station even when currently offline."""
        if not self.token or not location.city:
            return []
        try:
            payload = await self.http.get_json(
                "https://api.waqi.info/search/",
                params={"keyword": location.city, "token": self.token},
            )
        except Exception:
            return []
        if payload.get("status") != "ok":
            return []

        found: list[Station] = []
        for row in payload.get("data") or []:
            st = row.get("station") or {}
            geo = st.get("geo") or []
            if len(geo) != 2:
                continue
            try:
                st_lat, st_lon = float(geo[0]), float(geo[1])
            except (TypeError, ValueError):
                continue
            dist = round(haversine_km(location.latitude, location.longitude, st_lat, st_lon), 2)
            raw_aqi = str(row.get("aqi", "")).strip()
            aqi_val = int(raw_aqi) if raw_aqi.isdigit() and 0 <= int(raw_aqi) <= 500 else None
            found.append(
                Station(
                    id=str(row.get("uid", f"waqi-search-{dist}")),
                    name=st.get("name") or location.city,
                    latitude=st_lat,
                    longitude=st_lon,
                    source=self.name,
                    distance_km=dist,
                    available=aqi_val is not None,
                    aqi=aqi_val,
                )
            )
        found.sort(key=lambda s: s.distance_km if s.distance_km is not None else float("inf"))
        return found[:5]

    async def get_stations(self, location: Location) -> list[Station]:
        """Return nearest active WAQI centers plus any named offline local station for transparency."""
        try:
            bounded = await self.get_nearby_bounds_stations(location)
        except Exception:
            bounded = []
        searched = await self.search_city_stations(location)

        combined: dict[str, Station] = {}
        for st in searched + bounded:
            if st.id not in combined or (st.available and not combined[st.id].available):
                combined[st.id] = st

        if not combined:
            result = await self.get_location_reading(location)
            if result and result.get("station"):
                st = result["station"]
                dist = round(haversine_km(location.latitude, location.longitude, st.latitude, st.longitude), 2)
                return [st.model_copy(update={"distance_km": dist})]
            return []

        stations = list(combined.values())
        stations.sort(key=lambda s: s.distance_km if s.distance_km is not None else float("inf"))
        return stations[:12]

    async def get_station_readings(self, station: Station) -> list[PollutantReading]:
        """Return empty list because WAQI iaqi values are sub-indices, not CPCB concentrations."""
        return []

    async def get_location_reading(self, location: Location) -> dict | None:
        """Fetch the nearest WAQI station feed and extract reported AQI + sub_indices."""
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
