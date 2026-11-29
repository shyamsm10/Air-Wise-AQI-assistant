from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, Query

from app.api.routes.aqi import legacy_aqi
from app.services.container import Services, get_services
from app.services.india_locations import INDIA_LOCATIONS, STATE_CITIES

router = APIRouter(tags=["explorer"])


async def _city(city: str, services: Services):
    location = await services.location.geocode(city)
    return legacy_aqi(await services.aqi.for_location(location))


@router.get("/api/aqi/states")
async def states(services: Services = Depends(get_services)):
    rows = await asyncio.gather(*(_city(capital, services) for capital in INDIA_LOCATIONS.values()), return_exceptions=True)
    result = [{"state": state, "capital": capital, "aqi": row["aqi"], "category": row["category"], "standard": row["standard"], "data_quality": row["data_quality"], "station": row.get("station"), "station_summary": row.get("station_summary")} for (state, capital), row in zip(INDIA_LOCATIONS.items(), rows) if not isinstance(row, Exception)]
    return {"states": sorted(result, key=lambda item: item["aqi"], reverse=True)}


@router.get("/api/aqi/cities")
async def cities(state: str = Query(min_length=2, max_length=100), services: Services = Depends(get_services)):
    names = STATE_CITIES.get(state, [INDIA_LOCATIONS.get(state, state)])
    rows = await asyncio.gather(*(_city(city, services) for city in names), return_exceptions=True)
    return {"state": state, "cities": [{"city": city, "aqi": row["aqi"], "category": row["category"], "standard": row["standard"], "data_quality": row["data_quality"], "station": row.get("station"), "station_summary": row.get("station_summary")} for city, row in zip(names, rows) if not isinstance(row, Exception)]}


@router.get("/api/aqi/search")
async def search(q: str = Query(min_length=2, max_length=100), services: Services = Depends(get_services)):
    # Return geocoded Indian results without pretending each result has an
    # official reading before its dedicated lookup has completed.
    payload = await services.location.http.get_json("https://geocoding-api.open-meteo.com/v1/search", params={"name": q, "count": 8, "language": "en", "format": "json"})
    return {"results": [{"name": item.get("name"), "state": item.get("admin1"), "country": item.get("country"), "latitude": item.get("latitude"), "longitude": item.get("longitude")} for item in payload.get("results", []) if item.get("country_code") == "IN"]}
