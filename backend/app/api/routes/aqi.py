from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query

from app.models.aqi import AQIResponse, DataQualityStatus
from app.services.container import Services, get_services
from app.utils_geo import haversine_km

router = APIRouter(tags=["air-quality"])


def _tone(value: int | None, standard: str = "") -> str:
    if value is None:
        return "moderate"
    if standard == "INDIA_CPCB":
        if value <= 50:
            return "good"
        if value <= 100:
            return "moderate"
        if value <= 200:
            return "unhealthy"
        if value <= 300:
            return "very-unhealthy"
        return "hazardous"
    if value <= 50:
        return "good"
    if value <= 100:
        return "moderate"
    if value <= 200:
        return "unhealthy"
    if value <= 300:
        return "very-unhealthy"
    return "hazardous"


def _category_label(result: AQIResponse) -> str:
    if result.aqi.category:
        return result.aqi.category
    value = result.aqi.value
    if value is None:
        return "Unavailable"
    if result.aqi.standard == "INDIA_CPCB":
        if value <= 50:
            return "Good"
        if value <= 100:
            return "Satisfactory"
        if value <= 200:
            return "Moderately Polluted"
        if value <= 300:
            return "Poor"
        if value <= 400:
            return "Very Poor"
        return "Severe"
    if value <= 50:
        return "Good"
    if value <= 100:
        return "Moderate"
    if value <= 150:
        return "Unhealthy for Sensitive Groups"
    if value <= 200:
        return "Unhealthy"
    if value <= 300:
        return "Very Unhealthy"
    return "Hazardous"


def _plain_advice(tone: str, status: DataQualityStatus, source: str) -> str:
    base = {
        "good": "Air quality looks clear for normal outdoor walks, school runs, and brief fresh-air ventilation.",
        "moderate": "Most daily plans can continue; children, older adults, and people with asthma may prefer gentler pacing.",
        "unhealthy": "Consider shifting vigorous outdoor exercise indoors and keeping commutes away from busy traffic corridors.",
        "very-unhealthy": "Keep outdoor exertion brief, focus on cleaner indoor air, and use a well-fitted mask near busy roads.",
        "hazardous": "Prioritize clean indoor air, avoid unnecessary outdoor exertion, and limit indoor smoke sources.",
    }.get(tone, "Check local air quality details before planning extended outdoor activity.")
    if status == DataQualityStatus.ESTIMATED:
        return f"{base} Based on {source} model estimates rather than an official ground monitoring station."
    if status == DataQualityStatus.STALE:
        return f"{base} Note: this station reading is older than our preferred freshness window."
    return base


def legacy_aqi(result: AQIResponse) -> dict:
    value = result.aqi.value
    if value is None:
        raise HTTPException(503, "No current air-quality reading is available for this location.")
    tone = _tone(value, result.aqi.standard)
    category = _category_label(result)
    return {
        "city": result.location.city,
        "location": result.location.model_dump(),
        "aqi": value,
        "category": {
            "label": category,
            "tone": tone,
            "advice": _plain_advice(tone, result.data_quality.status, result.data_quality.source),
        },
        "source": result.data_quality.source,
        "source_type": result.data_quality.source_type.value,
        "observed_at": result.data_quality.observed_at.isoformat() if result.data_quality.observed_at else None,
        "retrieved_at": result.data_quality.retrieved_at.isoformat(),
        "updated": (result.data_quality.observed_at or result.data_quality.retrieved_at).isoformat(),
        "warnings": result.data_quality.warnings,
        "pollutants": {r.pollutant: r.concentration for r in result.pollutants if r.concentration is not None},
        "pollutant_details": [
            {
                "pollutant": r.pollutant,
                "concentration": r.concentration,
                "unit": r.unit,
                "averaging_period": r.averaging_period,
                "source": r.source,
                "source_type": r.source_type.value,
            }
            for r in result.pollutants
            if r.concentration is not None
        ],
        "dominant_pollutant": result.aqi.dominant_pollutant,
        "sub_indices": result.aqi.sub_indices,
        "standard": result.aqi.standard,
        "data_quality": result.data_quality.status.value,
        "station": result.station.model_dump() if result.station else None,
        "station_summary": result.station_summary.model_dump() if result.station_summary else None,
        "cache": result.cache.model_dump(mode="json"),
    }


@router.get("/api/aqi")
async def aqi(city: str = Query(min_length=2, max_length=100), refresh: bool = False, services: Services = Depends(get_services)):
    location = await services.location.geocode(city)
    return legacy_aqi(await services.aqi.for_location(location, force=refresh))


@router.get("/api/current")
async def current(latitude: float, longitude: float, refresh: bool = False, services: Services = Depends(get_services)):
    location = await services.location.reverse(latitude, longitude)
    aqi_result, weather_result = await asyncio.gather(
        services.aqi.for_location(location, force=refresh),
        services.weather.current(location, force=refresh),
    )
    weather, weather_cache = weather_result
    return {
        "aqi": legacy_aqi(aqi_result),
        "weather": weather,
        "location": location.model_dump(),
        "air_quality": aqi_result.model_dump(mode="json"),
        "weather_cache": weather_cache.model_dump(mode="json"),
    }


@router.get("/api/v2/aqi/current", response_model=AQIResponse)
async def current_v2(latitude: float, longitude: float, refresh: bool = False, services: Services = Depends(get_services)):
    location = await services.location.reverse(latitude, longitude)
    return await services.aqi.for_location(location, force=refresh)


@router.get("/api/v2/aqi/nearby-stations")
async def nearby_stations(latitude: float, longitude: float, services: Services = Depends(get_services)):
    location = await services.location.reverse(latitude, longitude)
    cpcb_stations = await services.aqi.cpcb.get_stations(location)
    openaq_stations = await services.aqi.openaq.get_stations(location)
    waqi_stations = await services.aqi.waqi.get_stations(location)
    stations = sorted(
        cpcb_stations + openaq_stations + waqi_stations,
        key=lambda st: st.distance_km if st.distance_km is not None else float("inf"),
    )
    return {
        "location": location.model_dump(),
        "stations": [
            station.model_copy(
                update={"distance_km": round(haversine_km(latitude, longitude, station.latitude, station.longitude), 2)}
            ).model_dump()
            for station in stations
        ],
    }


@router.get("/api/v2/aqi/forecast")
async def forecast(latitude: float, longitude: float, services: Services = Depends(get_services)):
    location = await services.location.reverse(latitude, longitude)
    return {"location": location.model_dump(), "forecast": await services.aqi.openmeteo.get_forecast(location)}


@router.get("/api/v2/aqi/stations/{station_id}/history")
async def station_history(station_id: str):
    raise HTTPException(501, "Historical readings require an authorized provider integration and are not currently available.")


@router.get("/api/v2/aqi/sources")
async def sources(services: Services = Depends(get_services)):
    return {
        "sources": [
            {
                "name": "CPCB",
                "category": "air_quality",
                "priority": 1,
                "enabled": services.aqi.cpcb.enabled,
                "standard": "INDIA_CPCB",
                "type": "monitoring_station",
                "required_env": ["CPCB_API_BASE_URL", "CPCB_API_TOKEN"],
                "note": "Official Indian monitoring station readings; enabled only through an authorized integration.",
            },
            {
                "name": "OpenAQ",
                "category": "air_quality",
                "priority": 2,
                "enabled": services.aqi.openaq.enabled,
                "standard": "US_EPA_AQI_2024",
                "type": "monitoring_station",
                "required_env": ["OPENAQ_API_KEY"],
                "note": "Official CPCB monitors and participating community low-cost sensors aggregated via OpenAQ v3.",
            },
            {
                "name": "WAQI",
                "category": "air_quality",
                "priority": 3,
                "enabled": bool(services.aqi.waqi.token),
                "standard": "WAQI_SOURCE_REPORTED",
                "type": "monitoring_station",
                "required_env": ["WAQI_API_TOKEN"],
                "note": "Inverse-distance weighted WAQI local station cluster and nearby sensors; never relabelled as CPCB NAQI.",
            },
            {
                "name": "Open-Meteo",
                "category": "air_quality",
                "priority": 4,
                "enabled": True,
                "standard": "US_EPA_AQI_MODEL",
                "type": "model_estimate",
                "required_env": [],
                "note": "Atmospheric model estimate and 72-hour forecast, never presented as an official station measurement.",
            },
        ],
        "integrations": [
            {
                "name": "OpenWeatherMap",
                "category": "weather",
                "enabled": services.weather.openweather.enabled,
                "fallback": "Open-Meteo Weather",
                "required_env": ["OPENWEATHER_API_KEY"],
                "note": "Optional weather provider; Open-Meteo supplies local meteorology when unconfigured.",
            },
            {
                "name": "Groq LLM",
                "category": "ai_assistant",
                "enabled": services.llm.enabled,
                "fallback": "Evidence-based deterministic guidance",
                "required_env": ["GROQ_API_KEY"],
                "note": "Language interpretation grounded strictly in validated backend context.",
            },
            {
                "name": "Notifications",
                "category": "alerts",
                "enabled": services.notifications.enabled,
                "fallback": "In-app freshness and threshold guidance",
                "required_env": [],
                "note": "Modular alert adapter ready for email, push, or SMS notification providers.",
            },
        ],
    }


@router.get("/api/v2/aqi/diagnostics")
async def diagnostics(latitude: float, longitude: float, services: Services = Depends(get_services)):
    location = await services.location.reverse(latitude, longitude)
    result = await services.aqi.for_location(location)
    return {
        "location": location.model_dump(),
        "quality": result.data_quality.model_dump(mode="json"),
        "station": result.station.model_dump() if result.station else None,
        "standard": result.aqi.standard,
        "cache": result.cache.model_dump(mode="json"),
    }
