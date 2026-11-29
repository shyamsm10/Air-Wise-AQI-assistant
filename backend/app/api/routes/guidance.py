from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.routes.aqi import legacy_aqi
from app.services.container import Services, get_services
from app.services.guidance_service import deterministic_guidance, impact_analysis, routine, safe_context

router = APIRouter(tags=["guidance"])


class ChatRequest(BaseModel):
    city: str = Field(min_length=2, max_length=100)
    message: str = Field(min_length=2, max_length=1500)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    household: str = Field(default="family", max_length=100)


class ImpactRequest(BaseModel):
    city: str = Field(min_length=2, max_length=100)
    action: str = Field(min_length=2, max_length=500)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    household: str = Field(default="family", max_length=100)


class RoutineRequest(BaseModel):
    city: str = Field(min_length=2, max_length=100)
    household: str = Field(default="family", max_length=100)
    commute_mode: str = Field(default="mixed", max_length=60)
    has_purifier: bool = False
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


async def _context(
    city: str,
    services: Services,
    latitude: float | None = None,
    longitude: float | None = None,
):
    if latitude is not None and longitude is not None:
        location = await services.location.reverse(latitude, longitude)
    else:
        location = await services.location.geocode(city)
    aqi, weather_data = await asyncio.gather(
        services.aqi.for_location(location),
        services.weather.current(location),
    )
    weather, _ = weather_data
    return aqi, weather


@router.post("/api/chat")
async def chat(request: ChatRequest, services: Services = Depends(get_services)):
    aqi, weather = await _context(request.city, services, request.latitude, request.longitude)
    fallback = deterministic_guidance(aqi, weather, question=request.message, household=request.household)
    context = {**safe_context(aqi, weather), "household_profile": request.household}
    content, mode = await services.llm.answer(context, request.message, fallback)
    return {"content": content, "mode": mode, "aqi": legacy_aqi(aqi), "weather": weather}


@router.post("/api/agent")
async def agent(request: ChatRequest, services: Services = Depends(get_services)):
    return await chat(request, services)


@router.post("/api/routine")
async def daily_routine(request: RoutineRequest, services: Services = Depends(get_services)):
    aqi, weather = await _context(request.city, services, request.latitude, request.longitude)
    plan = routine(
        aqi,
        weather,
        household=request.household,
        commute_mode=request.commute_mode,
        has_purifier=request.has_purifier,
    )
    mode = "evidence_based_guidance"
    if services.llm.enabled:
        prompt = (
            f"Write a calm 2-sentence tailored summary for a '{request.household}' household "
            f"(commute mode: {request.commute_mode}, HEPA purifier: {request.has_purifier}) "
            "based only on the validated AQI and weather context."
        )
        summary, llm_mode = await services.llm.answer(safe_context(aqi, weather), prompt, plan["summary"])
        if llm_mode == "groq":
            plan["summary"] = summary
            mode = "groq"
    return {"content": plan, "mode": mode, "aqi": legacy_aqi(aqi), "weather": weather}


@router.post("/api/impact")
async def impact(request: ImpactRequest, services: Services = Depends(get_services)):
    aqi, weather = await _context(request.city, services, request.latitude, request.longitude)
    analysis = impact_analysis(aqi, weather, request.action, household=request.household)
    mode = "evidence_based_guidance"
    if services.llm.enabled:
        prompt = (
            f"In 2 calm sentences, explain how '{request.action}' affects personal exposure and "
            f"local emissions in {aqi.location.city} right now without inventing numbers."
        )
        note, llm_mode = await services.llm.answer(safe_context(aqi, weather), prompt, analysis["exposure_effect"])
        if llm_mode == "groq":
            analysis["exposure_effect"] = note
            analysis["health"] = f"{note} {analysis['health_routine_effect']}"
            mode = "groq"
    return {"content": analysis, "mode": mode, "aqi": legacy_aqi(aqi), "weather": weather}
