from __future__ import annotations

import re

from app.models.aqi import AQIResponse, DataQualityStatus

HOUSEHOLD_LABELS = {
    "family": "Families & school-age children",
    "sensitive": "Asthma, respiratory, or heart-sensitive households",
    "older_adults": "Older adults & multi-generational homes",
    "commuter": "Daily commuters & outdoor workers",
    "remote": "Home-based / remote work households",
}


def safe_context(aqi: AQIResponse, weather: dict) -> dict:
    """Structured context for a language model; measurements stay backend-owned."""
    return {
        "location": aqi.location.model_dump(),
        "aqi": aqi.aqi.model_dump(),
        "station": aqi.station.model_dump() if aqi.station else None,
        "pollutants": [
            {"pollutant": p.pollutant, "concentration": p.concentration, "unit": p.unit}
            for p in aqi.pollutants
            if p.concentration is not None
        ],
        "data_quality": aqi.data_quality.model_dump(mode="json"),
        "weather": weather,
    }


def _severity_band(aqi: AQIResponse) -> str:
    value = aqi.aqi.value
    if value is None:
        return "unavailable"
    if value <= 50:
        return "good"
    if value <= 100:
        return "moderate"
    if value <= 200:
        return "unhealthy"
    if value <= 300:
        return "very-unhealthy"
    return "hazardous"


def _provenance_sentence(aqi: AQIResponse) -> str:
    status = aqi.data_quality.status
    source = aqi.data_quality.source
    if status == DataQualityStatus.ESTIMATED:
        return f"This reading comes from {source} atmospheric modeling (US EPA AQI scale), not an official CPCB ground station."
    if status == DataQualityStatus.STALE:
        return f"This {source} station reading is older than our preferred freshness window; verify local conditions before long outdoor plans."
    if status == DataQualityStatus.PARTIAL or aqi.aqi.standard != "INDIA_CPCB":
        return f"This reading is a supplementary index reported by {source} rather than a full CPCB National AQI calculation."
    return f"Validated CPCB National AQI reading from {source}."


def _weather_smog_note(weather: dict, band: str) -> str:
    wind = float(weather.get("wind_speed") or 0)
    temp = float(weather.get("temperature") or 20)
    humidity = float(weather.get("humidity") or 50)
    condition = str(weather.get("condition") or "").lower()

    if band in {"unhealthy", "very-unhealthy", "hazardous"} and wind < 9:
        if temp <= 18 or "mist" in condition:
            return "Light winds and cool/misty air can slow dispersion and keep winter smog closer to street level, especially early morning and late evening."
        return "Light winds are limiting dispersion right now, so roadside and neighbourhood smoke can linger longer than usual."
    if "rain" in condition or "showers" in condition:
        return "Rain can help wash down coarser dust particles, though fine combustion particles near traffic may still persist."
    if wind >= 16:
        return f"Steadier winds ({round(wind)} km/h) are helping disperse surface pollution, though conditions can still vary near busy roads."
    if humidity >= 75 and temp <= 16:
        return "Cool, humid air increases the chance of morning mist trapping fine particulates near ground level."
    return f"Current weather is {weather.get('condition', 'clear').lower()} at {weather.get('temperature', '--')}°C with {round(wind)} km/h winds."


def _dominant_pollutant_note(aqi: AQIResponse) -> str | None:
    by_name = {p.pollutant.lower(): p.concentration for p in aqi.pollutants if p.concentration is not None}
    pm25 = by_name.get("pm2_5")
    pm10 = by_name.get("pm10")
    no2 = by_name.get("no2")
    o3 = by_name.get("o3")
    if pm25 is not None and pm25 >= 60:
        return f"Fine particles (PM2.5 at {round(pm25, 1)} µg/m³) are elevated and can penetrate deep indoors; sealing drafts and minimizing indoor combustion matters most."
    if pm10 is not None and pm10 >= 100:
        return f"Coarse dust (PM10 at {round(pm10, 1)} µg/m³) is elevated; damp-mopping floors and avoiding dusty roadside corridors helps."
    if no2 is not None and no2 >= 40:
        return f"Nitrogen dioxide (NO2 at {round(no2, 1)} µg/m³) points to traffic or combustion emissions; side streets away from main roads reduce exposure."
    if o3 is not None and o3 >= 100:
        return f"Ground-level ozone (O3 at {round(o3, 1)} µg/m³) tends to peak in sunny afternoons; schedule outdoor exercise earlier or later."
    return None


def _matches_any(text: str, patterns: tuple[str, ...]) -> bool:
    """Return True when any whole-word or prefix pattern matches text."""
    return any(re.search(pat, text) for pat in patterns)


def _question_focus_lead(
    question: str,
    aqi: AQIResponse,
    weather: dict,
    band: str,
    household: str,
) -> str | None:
    """Return a concise question-focused opening sentence tailored to telemetry."""
    q = question.lower().strip()
    if not q:
        return None
    city = aqi.location.city
    value = aqi.aqi.value
    temp = weather.get("temperature")
    feels = weather.get("feels_like")
    hum = weather.get("humidity")
    wind = weather.get("wind_speed")
    cond = weather.get("condition", "Clear")

    if _matches_any(q, (r"\bweather\b", r"\btemp(?:erature)?\b", r"\brain\b", r"\bhumidity\b", r"\bwinds?\b", r"\bclimate\b", r"\bforecast\b", r"\bsunny\b", r"\bcold\b", r"\bhot\b")):
        feels_part = f" (feels like {feels}°C)" if feels is not None else ""
        return (
            f"Right now in {city}, it’s {cond.lower()} at {temp if temp is not None else '--'}°C{feels_part} "
            f"with {hum if hum is not None else '--'}% humidity and {wind if wind is not None else '--'} km/h winds."
        )
    if _matches_any(q, (r"\bventilat\w*\b", r"\bwindows?\b", r"\bfresh air\b", r"\bair out\b", r"\bindoors?\b", r"\binside\b", r"\bpurifier\b", r"\bhepa\b", r"\bcook\w*\b")):
        if band in {"unhealthy", "very-unhealthy", "hazardous"}:
            return (
                f"With {city} at {value} AQI, keep outer windows closed during peak haze and run kitchen exhaust or a covered pot while cooking; "
                "if you need fresh air, air rooms briefly only during clearer midday breezes."
            )
        return f"At {value} AQI in {city}, brief cross-ventilation away from traffic-facing windows works well."
    if _matches_any(q, (r"\bmasks?\b", r"\bn95\b", r"\bkn95\b", r"\bcommut\w*\b", r"\btravel\w*\b", r"\bschools?\b", r"\bkids?\b", r"\bchild(?:ren)?\b", r"\bwalk\w*\b", r"\brun\w*\b", r"\bjog\w*\b", r"\boutdoors?\b", r"\bplay\w*\b")):
        if band in {"very-unhealthy", "hazardous"}:
            extra = "especially for children, older adults, or asthma-sensitive family members, " if household in {"family", "sensitive", "older_adults"} else ""
            return (
                f"At {value} AQI in {city}, {extra}long outdoor walks or vigorous exercise are best shifted indoors; "
                "for unavoidable short trips, a snug N95/KN95 mask helps reduce particulate inhalation."
            )
        if band == "unhealthy":
            return f"At {value} AQI in {city}, keep outdoor walks brief on quieter lanes away from heavy traffic and avoid strenuous exertion."
        return f"At {value} AQI in {city}, short walks and regular outdoor plans look comfortable—keep hydration and sensitive-group pacing in mind."
    return None


def deterministic_guidance(
    aqi: AQIResponse,
    weather: dict | None = None,
    question: str = "",
    household: str = "family",
) -> str:
    band = _severity_band(aqi)
    value = aqi.aqi.value
    city = aqi.location.city
    provenance = _provenance_sentence(aqi)
    weather_note = _weather_smog_note(weather or {}, band) if weather else ""
    lead = _question_focus_lead(question, aqi, weather or {}, band, household)
    summary_by_band = {
        "good": f"In {city}, air quality ({value} AQI) is generally supportive of normal outdoor plans and fresh-air ventilation.",
        "moderate": f"In {city}, air quality ({value} AQI) is moderate. Most people can keep regular routines while watching how sensitive family members feel.",
        "unhealthy": f"In {city}, air quality ({value} AQI) is elevated. Shorter outdoor windows, lower-traffic routes, and cleaner indoor cooking routines can meaningfully trim exposure.",
        "very-unhealthy": f"In {city}, air quality ({value} AQI) is poor. Keep strenuous activity indoors, build a cleaner-air room at home, and reduce avoidable local emissions.",
        "hazardous": f"In {city}, air quality ({value} AQI) is severe. Stay indoors where practical, filter indoor air if possible, and avoid burning or high-smoke activities.",
        "unavailable": f"Current air-quality readings for {city} are temporarily unavailable. Use conservative indoor ventilation habits until a fresh reading loads.",
    }[band]
    parts = [lead, summary_by_band, weather_note, provenance] if lead else [summary_by_band, weather_note, provenance]
    return " ".join(part for part in parts if part)


HOUSEHOLD_STEP_PRESETS = {
    "sensitive": {
        "time": "Sensitive care",
        "category": "health-aware routine",
        "action": "Keep prescribed inhalers or action plans accessible and shift aerobic exercise indoors on elevated-AQI days.",
        "impact": "Lowers respiratory irritation from sudden particulate spikes without disrupting gentle indoor movement.",
    },
    "older_adults": {
        "time": "Midday check",
        "category": "health-aware routine",
        "action": "Prefer gentle indoor stretching or brief midday courtyard walks only when visibility and afternoon dispersion improve.",
        "impact": "Reduces cardiovascular and breathing strain during cool, hazy mornings and evenings.",
    },
    "commuter": {
        "time": "Commute window",
        "category": "low-emission travel",
        "action": "Use metro, bus, carpool, or quieter parallel streets; wear a well-fitted N95/KN95 mask along congested junctions.",
        "impact": "Cuts personal inhalation of roadside exhaust and avoids adding cold-start vehicle emissions.",
    },
    "family": {
        "time": "Family & school",
        "category": "health-aware routine",
        "action": "Plan active outdoor games for periods when local AQI dips or switch to indoor reading, games, and gentle movement during spikes.",
        "impact": "Keeps children active while reducing cumulative fine-particle inhalation.",
    },
}

COMMUTE_TRAVEL_ADVICE = {
    "car": "Set vehicle ventilation to recirculate in heavy traffic, combine errands into a single warm-engine loop, and avoid idling outside schools.",
    "two_wheeler": "Use a snug N95/KN95 mask and visor on arterial roads, and pick slightly slower residential roads away from diesel buses.",
    "transit_walk": "Walk on side streets set back from main traffic lanes and favor rail or electric transit for longer trips.",
    "mixed": "Batch local errands into one trip, favor metro/transit or walking on quieter lanes, and skip short car starts when safe.",
}


def routine(
    aqi: AQIResponse,
    weather: dict,
    *,
    household: str = "family",
    commute_mode: str = "mixed",
    has_purifier: bool = False,
) -> dict:
    """Build a structured 4-step daily routine, indoor strategy, and low-emission alternatives."""
    band = _severity_band(aqi)
    wind = float(weather.get("wind_speed") or 0)
    high_pollution = band in {"unhealthy", "very-unhealthy", "hazardous"}
    household_label = HOUSEHOLD_LABELS.get(household, HOUSEHOLD_LABELS["family"])
    pollutant_note = _dominant_pollutant_note(aqi)
    weather_note = _weather_smog_note(weather, band)

    morning_action = (
        "Check the morning reading and wind speed before outdoor exercise or school drop-off; delay vigorous outdoor play until midday warmth lifts stagnant winter air."
        if high_pollution and wind < 12
        else "Check the current reading before heading out; keep outdoor walks brisk and choose tree-lined or low-traffic lanes where available."
        if high_pollution
        else "Morning conditions are favorable for normal school runs and outdoor movement; recheck if haze builds later."
    )
    morning_impact = (
        "Avoids peak morning inversion hours when fine particles concentrate near street level."
        if high_pollution
        else "Maintains healthy daily activity while building an air-aware habit."
    )

    household_step = HOUSEHOLD_STEP_PRESETS.get(household, HOUSEHOLD_STEP_PRESETS["family"])
    travel_action = COMMUTE_TRAVEL_ADVICE.get(commute_mode, COMMUTE_TRAVEL_ADVICE["mixed"])

    indoor_action = (
        "Run a properly sized HEPA purifier in the main bedroom or living room with doors closed, keep kitchen exhaust on while cooking, and skip incense or candles."
        if has_purifier
        else "Create one cleaner-air room with windows shut during spikes, use pot lids and kitchen exhaust while cooking, damp-mop dust instead of dry sweeping, and avoid incense or indoor smoke."
    )

    steps = [
        {"time": "08:00 – 09:30 AM", "category": "exposure timing", "action": morning_action, "impact": morning_impact},
        household_step,
        {
            "time": "01:30 – 04:00 PM",
            "category": "low-emission choice",
            "action": travel_action,
            "impact": "Lowers personal roadside exposure and reduces local tailpipe and brake-dust emissions.",
        },
        {
            "time": "Evening & Home",
            "category": "household air",
            "action": indoor_action,
            "impact": "Limits indoor PM2.5 buildup from cooking, dust resuspension, and outdoor infiltration.",
        },
    ]

    indoor_actions = [
        "Time brief cross-ventilation for midday hours only when outdoor readings drop below indoor comfort levels.",
        "Cover pans, lower frying temperatures, and vent steam outdoors during cooking.",
        "Damp-wipe surfaces and entry mats so settled dust is removed rather than swept back into the air.",
    ]
    if has_purifier:
        indoor_actions[0] = "Keep your HEPA purifier running on a quiet steady setting in your primary clean-air room while outdoor haze is elevated."

    lower_emission_alternatives = [
        "Consolidate grocery, pharmacy, and school errands into one planned trip rather than multiple short cold-start drives.",
        "Choose metro, public bus, shared rides, or low-traffic walking routes when outdoor AQI allows.",
        "Avoid burning garden leaves, waste, or solid fuels locally; report open burning through municipal channels.",
    ]

    title_by_band = {
        "good": "Balanced fresh-air and low-emission routine",
        "moderate": "Mindful daily routine for changing urban air",
        "unhealthy": "Exposure-light routine for hazy conditions",
        "very-unhealthy": "Clean-air-first routine for heavy smog",
        "hazardous": "High-protection indoor routine for severe smog",
        "unavailable": "Conservative air-aware daily routine",
    }

    return {
        "title": title_by_band[band],
        "summary": deterministic_guidance(aqi, weather),
        "plain_language_meaning": (
            f"{household_label}: focus on reducing time near busy roads and keeping indoor combustion low."
            if high_pollution
            else f"{household_label}: conditions are manageable today; keep routines steady and verify updates before evening."
        ),
        "weather_context": weather_note,
        "pollutant_context": pollutant_note,
        "household_label": household_label,
        "steps": steps,
        "indoor_actions": indoor_actions,
        "lower_emission_alternatives": lower_emission_alternatives,
        "provenance_note": _provenance_sentence(aqi),
    }


ACTION_PROFILES = [
    {
        "keywords": ("public transport", "metro", "bus", "transit", "carpool", "errand", "combine", "trip", "drive", "car"),
        "headline": "Fewer vehicle kilometers mean cleaner neighbourhood air and lower roadside exposure.",
        "exposure": "Replacing solo car or two-wheeler trips on congested roads reduces time spent directly inside tailpipe exhaust plumes, especially during winter inversion hours.",
        "health_routine": "Pairs well with walking slightly away from main curb lanes to stations and keeping breathing pace steady when AQI is elevated.",
        "household_air": "Indirectly helps keep parked-garage fumes and tracked-in road dust out of entryways.",
        "environment": "Eliminates cold-start engine emissions (when catalytic converters are still warming up) and cuts local NOx, CO, and particulate emissions.",
    },
    {
        "keywords": ("cook", "lid", "kitchen", "exhaust", "fry", "stove", "incense", "smoke"),
        "headline": "Cleaner cooking habits protect the air your family breathes most hours of the day.",
        "exposure": "High-heat frying and unvented combustion can briefly push indoor PM2.5 above outdoor winter smog levels; lids and exhaust fans capture particles at the source.",
        "health_routine": "Helps sensitive family members, infants, and elders breathe more comfortably during meal prep without sealing off the whole home.",
        "household_air": "Prevents fine cooking aerosols and cooking odors from spreading from the kitchen into bedrooms and living spaces.",
        "environment": "Lower-heat, covered cooking also trims household cooking fuel or electricity use over time.",
    },
    {
        "keywords": ("clean-air room", "purifier", "hepa", "indoor", "ventilat", "window", "mop", "dust"),
        "headline": "A dedicated clean-air room gives your household a reliable recovery space during smog episodes.",
        "exposure": "Reducing outdoor air infiltration in one main room during peak smog lowers total daily particle intake across sleep and study hours.",
        "health_routine": "Gives children and asthma-sensitive family members a predictable indoor space to rest and sleep comfortably.",
        "household_air": "Combining closed drafts during spikes with damp-mopping and HEPA filtration (if available) keeps indoor particulate levels noticeably steadier.",
        "environment": "Focusing filtration on one occupied room instead of cooling or filtering an entire empty house saves energy.",
    },
    {
        "keywords": ("walk", "cycle", "bike", "exercise", "run", "park", "mask", "n95"),
        "headline": "Timing and route choices let you stay active while limiting particle inhalation.",
        "exposure": "Shifting movement away from rush-hour arterial roads or into midday dispersion windows can cut exposure to fresh traffic exhaust compared with roadside exercise.",
        "health_routine": "Preserves daily physical activity while adapting intensity to current AQI; a well-fitted N95/KN95 helps on unavoidable high-AQI commutes.",
        "household_air": "Leaving dusty shoes at the door after outdoor trips prevents outdoor particulates from resuspending indoors.",
        "environment": "Choosing walking or cycling on cleaner days replaces short motorized trips with zero tailpipe emissions.",
    },
    {
        "keywords": ("burn", "waste", "leaf", "heater", "wood", "coal"),
        "headline": "Preventing open or solid-fuel burning avoids intense localized smoke spikes.",
        "exposure": "Biomass and waste smoke release dense fine particulates and irritating gases right at breathing height across neighbouring homes.",
        "health_routine": "Protects nearby households, children, and outdoor workers from sudden acute smoke episodes.",
        "household_air": "Keeps acrid smoke from infiltrating neighbouring windows and hallways during calm winter evenings.",
        "environment": "Composting dry leaves and choosing electric or clean heating cuts black carbon and toxic open-burning emissions.",
    },
]


def impact_analysis(aqi: AQIResponse, weather: dict, action: str, *, household: str = "family") -> dict:
    lowered = action.lower()
    matched = next((profile for profile in ACTION_PROFILES if any(k in lowered for k in profile["keywords"])), None)
    band = _severity_band(aqi)
    value = aqi.aqi.value
    city = aqi.location.city

    if not matched:
        matched = {
            "headline": f"A practical air-aware shift for {city}.",
            "exposure": "Prioritizing lower-traffic routes, shorter high-AQI outdoor exertion, or cleaner indoor habits helps reduce cumulative particulate exposure.",
            "health_routine": "Easy to adapt around school, work, and sensitive household schedules without disrupting essential daily tasks.",
            "household_air": "Supports steadier indoor air quality when paired with smoke-free cooking and damp dust cleaning.",
            "environment": "Replacing short fuel-burning activities with cleaner alternatives reduces local urban emissions.",
        }

    context_suffix = (
        f" With {city} currently at {value} AQI ({_provenance_sentence(aqi)}), this choice is especially relevant right now."
        if value is not None
        else ""
    )
    if band in {"very-unhealthy", "hazardous"}:
        next_step = f"{action} — pair this today with staying away from main traffic corridors and keeping one indoor room smoke-free."
    else:
        next_step = f"{action} — check local conditions again before evening peak traffic."

    return {
        "headline": matched["headline"],
        "exposure_effect": matched["exposure"] + context_suffix,
        "health_routine_effect": matched["health_routine"],
        "household_air_effect": matched["household_air"],
        "environmental_effect": matched["environment"],
        "health": f"{matched['exposure']} {matched['health_routine']}",
        "environment": matched["environment"],
        "next_step": next_step,
        "household_label": HOUSEHOLD_LABELS.get(household, HOUSEHOLD_LABELS["family"]),
        "data_basis": _provenance_sentence(aqi),
        "uncertainty_note": "Actual exposure and emissions changes depend on trip distance, local traffic, ventilation, and building sealing; AirWise does not fabricate exact numeric savings without direct measurement.",
    }
