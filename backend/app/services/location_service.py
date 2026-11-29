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
        """Resolve coordinates to an Indian locality via OpenStreetMap Nominatim."""
        self.validate_coordinates(latitude, longitude)
        payload = await self.http.get_json(
            "https://nominatim.openstreetmap.org/reverse",
            headers={"User-Agent": "AirWise/3.0"},
            params={"lat": latitude, "lon": longitude, "format": "jsonv2", "addressdetails": 1, "zoom": 10},
        )
        address = payload.get("address") or {}
        city = (
            address.get("city")
            or address.get("town")
            or address.get("village")
            or address.get("municipality")
            or address.get("city_district")
            or address.get("state_district")
        )
        if not city:
            raise NotFound("The current coordinates could not be mapped to a locality.")
        return Location(
            city=city,
            latitude=latitude,
            longitude=longitude,
            state=address.get("state"),
            country=address.get("country", "India"),
        )

    async def geocode(self, city: str) -> Location:
        """Resolve a city or district name to coordinates, preferring matches inside India."""
        if not city.strip():
            raise InvalidLocation("A city is required.")
        payload = await self.http.get_json(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": city, "count": 5, "language": "en", "format": "json"},
        )
        rows = payload.get("results") or []
        row = next((item for item in rows if item.get("country_code") == "IN"), rows[0] if rows else None)
        if not row:
            raise NotFound(f"Could not find '{city}'.")
        return Location(
            city=row.get("name", city),
            latitude=float(row["latitude"]),
            longitude=float(row["longitude"]),
            state=row.get("admin1"),
            country=row.get("country", "India"),
        )
