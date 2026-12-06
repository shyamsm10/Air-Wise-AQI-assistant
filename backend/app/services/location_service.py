from __future__ import annotations

from app.core.exceptions import InvalidLocation, NotFound
from app.models.aqi import Location
from app.providers.base import ResilientHttpClient


class LocationService:
    """Geocodes city/district names (preferring India) and reverse-geocodes coordinates."""

    def __init__(self) -> None:
        self.http = ResilientHttpClient("Nominatim")

    @staticmethod
    def validate_coordinates(latitude: float, longitude: float) -> None:
        """Validate geographic bounds and raise InvalidLocation outside [-90,90] / [-180,180]."""
        if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
            raise InvalidLocation("Latitude or longitude is outside the valid geographic range.")

    async def reverse(self, latitude: float, longitude: float) -> Location:
        """Resolve coordinates to an Indian neighborhood/city via OpenStreetMap Nominatim."""
        self.validate_coordinates(latitude, longitude)
        payload = await self.http.get_json(
            "https://nominatim.openstreetmap.org/reverse",
            headers={"User-Agent": "AirWise/3.0"},
            params={"lat": latitude, "lon": longitude, "format": "jsonv2", "addressdetails": 1, "zoom": 14},
        )
        address = payload.get("address") or {}
        locality = (
            address.get("suburb")
            or address.get("neighbourhood")
            or address.get("quarter")
            or address.get("town")
            or address.get("village")
        )
        base_city = (
            address.get("city")
            or address.get("municipality")
            or address.get("city_district")
            or address.get("state_district")
        )
        if locality and base_city and locality.lower() != base_city.lower():
            city = f"{locality}, {base_city}"
        else:
            city = locality or base_city
        if not city:
            raise NotFound("The current coordinates could not be mapped to a locality.")
        return Location(
            city=city,
            latitude=latitude,
            longitude=longitude,
            state=address.get("state"),
            country=address.get("country", "India"),
        )

    async def _geocode_nominatim(self, query: str) -> Location | None:
        """Resolve neighborhood, colony, or 'locality, city' queries via OpenStreetMap Nominatim."""
        for params in (
            {"q": query, "countrycodes": "in", "format": "jsonv2", "addressdetails": 1, "limit": 5},
            {"q": query, "format": "jsonv2", "addressdetails": 1, "limit": 5},
        ):
            try:
                rows = await self.http.get_json(
                    "https://nominatim.openstreetmap.org/search",
                    headers={"User-Agent": "AirWise/3.0"},
                    params=params,
                )
            except Exception:
                continue
            if not isinstance(rows, list) or not rows:
                continue
            row = rows[0]
            address = row.get("address") or {}
            locality = (
                address.get("suburb")
                or address.get("neighbourhood")
                or address.get("quarter")
                or address.get("town")
                or address.get("village")
                or row.get("name")
            )
            base_city = (
                address.get("city")
                or address.get("municipality")
                or address.get("state_district")
            )
            if locality and base_city and locality.lower() != base_city.lower():
                label = f"{locality}, {base_city}"
            else:
                label = locality or base_city or query
            return Location(
                city=label,
                latitude=float(row["lat"]),
                longitude=float(row["lon"]),
                state=address.get("state"),
                country=address.get("country", "India"),
            )
        return None

    async def _geocode_openmeteo(self, query: str, prefer_in_only: bool = False) -> Location | None:
        """Query Open-Meteo geocoding safely and optionally require an Indian match."""
        try:
            payload = await self.http.get_json(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": query, "count": 5, "language": "en", "format": "json"},
            )
        except Exception:
            return None
        rows = payload.get("results") or []
        row = next((item for item in rows if item.get("country_code") == "IN"), None)
        if not row and not prefer_in_only and rows:
            row = rows[0]
        if not row:
            return None
        return Location(
            city=row.get("name", query),
            latitude=float(row["latitude"]),
            longitude=float(row["longitude"]),
            state=row.get("admin1"),
            country=row.get("country", "India"),
        )

    async def geocode(self, city: str) -> Location:
        """Resolve a neighborhood, locality, city, or district name (preferring India)."""
        cleaned = " ".join(city.replace(",", ", ").split())
        if not cleaned:
            raise InvalidLocation("A city is required.")

        if "," not in cleaned:
            in_match = await self._geocode_openmeteo(cleaned, prefer_in_only=True)
            if in_match:
                return in_match
            nom = await self._geocode_nominatim(cleaned)
            if nom:
                return nom
            global_match = await self._geocode_openmeteo(cleaned, prefer_in_only=False)
            if global_match:
                return global_match
        else:
            nom = await self._geocode_nominatim(cleaned)
            if nom:
                return nom
            head = cleaned.split(",", 1)[0].strip()
            if head:
                head_match = await self._geocode_openmeteo(head, prefer_in_only=False)
                if head_match:
                    return head_match

        raise NotFound(f"Could not find '{city}'.")
