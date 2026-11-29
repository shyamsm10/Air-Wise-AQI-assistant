from datetime import datetime, timezone

from app.api.routes.aqi import legacy_aqi
from app.api.routes.health import health
from app.models.aqi import (
    AQIResponse,
    AQIValue,
    DataQuality,
    DataQualityStatus,
    Location,
    PollutantReading,
    SourceType,
)
from app.services.guidance_service import deterministic_guidance, impact_analysis, routine


def _sample_aqi(
    value: int = 240,
    standard: str = "US_EPA_AQI_MODEL",
    status: DataQualityStatus = DataQualityStatus.ESTIMATED,
) -> AQIResponse:
    now = datetime.now(timezone.utc)
    return AQIResponse(
        location=Location(city="Delhi", latitude=28.6139, longitude=77.2090, state="Delhi", country="India"),
        aqi=AQIValue(value=value, standard=standard),
        pollutants=[
            PollutantReading(
                pollutant="pm2_5",
                concentration=118.0,
                unit="ug/m3",
                retrieved_at=now,
                averaging_period="model_current",
                source="Open-Meteo",
                source_type=SourceType.MODEL_ESTIMATE,
            )
        ],
        data_quality=DataQuality(
            status=status,
            source="Open-Meteo",
            source_type=SourceType.MODEL_ESTIMATE,
            observed_at=now,
            retrieved_at=now,
            warnings=["This is a model estimate, not an official CPCB monitoring-station AQI."],
        ),
    )


def test_health_endpoint_describes_source_aware_architecture():
    response = health()
    assert response["architecture"] == "source-aware-v2"


def test_legacy_aqi_preserves_fields_and_adds_provenance_details():
    payload = legacy_aqi(_sample_aqi())
    assert payload["city"] == "Delhi"
    assert payload["location"]["latitude"] == 28.6139
    assert payload["category"]["label"] == "Very Unhealthy"
    assert payload["category"]["tone"] == "very-unhealthy"
    assert payload["pollutants"]["pm2_5"] == 118.0
    assert payload["pollutant_details"][0]["unit"] == "ug/m3"
    assert payload["data_quality"] == "ESTIMATED"


def test_routine_adapts_to_household_and_purifier():
    aqi = _sample_aqi()
    weather = {"temperature": 14, "humidity": 78, "wind_speed": 5, "condition": "Mist"}
    plan = routine(aqi, weather, household="sensitive", commute_mode="two_wheeler", has_purifier=True)
    assert len(plan["steps"]) == 4
    assert any("HEPA purifier" in s["action"] for s in plan["steps"])
    assert any("inhalers" in s["action"] for s in plan["steps"])
    assert plan["indoor_actions"]
    assert plan["lower_emission_alternatives"]


def test_impact_analysis_is_action_specific_without_fabricated_numbers():
    aqi = _sample_aqi()
    weather = {"temperature": 15, "humidity": 70, "wind_speed": 6, "condition": "Mist"}
    result = impact_analysis(aqi, weather, "Use pot lids and kitchen exhaust while cooking", household="family")
    assert "cooking" in result["headline"].lower()
    assert result["exposure_effect"]
    assert result["household_air_effect"]
    assert result["environmental_effect"]
    assert "kg co2" not in result["environmental_effect"].lower()
    assert "Open-Meteo" in deterministic_guidance(aqi, weather)


def test_deterministic_guidance_addresses_weather_questions_directly():
    aqi = _sample_aqi()
    weather = {"temperature": 24, "feels_like": 24, "humidity": 57, "wind_speed": 11, "condition": "Clear"}
    answer = deterministic_guidance(aqi, weather, question="what is todays weather?")
    assert "24°C" in answer
    assert "57%" in answer
    assert "11 km/h" in answer
