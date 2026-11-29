from fastapi import APIRouter, Depends, Query

from app.services.container import Services, get_services

router = APIRouter(tags=["weather"])


@router.get("/api/weather")
async def weather(city: str = Query(min_length=2, max_length=100), refresh: bool = False, services: Services = Depends(get_services)):
    """Return current meteorology for the geocoded city."""
    location = await services.location.geocode(city)
    result, cache = await services.weather.current(location, force=refresh)
    return {**result, "cache": cache.model_dump(mode="json")}


@router.get("/api/v2/weather/current")
async def weather_current(latitude: float, longitude: float, refresh: bool = False, services: Services = Depends(get_services)):
    """Return normalized meteorology and location metadata for GPS coordinates."""
    location = await services.location.reverse(latitude, longitude)
    result, cache = await services.weather.current(location, force=refresh)
    return {"location": location.model_dump(), "weather": result, "cache": cache.model_dump(mode="json")}
