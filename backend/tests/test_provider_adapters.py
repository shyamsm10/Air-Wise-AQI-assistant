from app.api.routes.aqi import sources
from app.core.config import Settings
from app.providers.cpcb import CPCBProvider
from app.providers.groq import GroqLLMProvider
from app.providers.notifications import UnconfiguredNotificationProvider
from app.providers.openweather import OpenWeatherProvider
from app.providers.waqi import WAQIProvider
from app.services.container import Services


def _run_sync(coro):
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    finally:
        coro.close()


def test_cpcb_provider_is_disabled_without_authorized_configuration():
    provider = CPCBProvider(Settings())
    assert provider.enabled is False


def test_waqi_provider_does_not_query_without_a_token():
    provider = WAQIProvider(Settings())
    assert provider.token == ""


def test_groq_provider_falls_back_when_unconfigured():
    provider = GroqLLMProvider(Settings())
    assert provider.enabled is False
    answer, mode = _run_sync(provider.answer({"aqi": 100}, "Is it safe?", "Fallback guidance"))
    assert answer == "Fallback guidance"
    assert mode == "deterministic_fallback"


def test_groq_provider_builds_ordered_fallback_models():
    provider = GroqLLMProvider(Settings(groq_api_key="test-key", groq_model="custom-model"))
    models = provider._candidate_models()
    assert models[0] == "custom-model"
    assert "openai/gpt-oss-120b" in models
    assert "openai/gpt-oss-20b" in models


def test_optional_weather_and_notification_adapters_report_unconfigured():
    assert OpenWeatherProvider(Settings()).enabled is False
    notifier = UnconfiguredNotificationProvider()
    assert notifier.enabled is False
    res = _run_sync(notifier.send_alert("user@example.com", "Alert", "Body"))
    assert res["sent"] is False


def test_sources_endpoint_lists_air_quality_and_integration_adapters():
    payload = _run_sync(sources(Services()))
    source_names = {item["name"] for item in payload["sources"]}
    integration_names = {item["name"] for item in payload["integrations"]}
    assert {"CPCB", "OpenAQ", "WAQI", "Open-Meteo"} <= source_names
    assert {"OpenWeatherMap", "Groq LLM", "Notifications"} <= integration_names


def test_openaq_provider_is_disabled_without_key_and_computes_us_aqi_when_configured():
    from app.calculations.us_aqi import calculate_us_aqi
    from app.models.aqi import Location
    from app.providers.openaq import OpenAQProvider

    disabled = OpenAQProvider(Settings())
    assert disabled.enabled is False
    assert _run_sync(disabled.get_stations(Location(city="Delhi", latitude=28.622, longitude=77.049))) == []

    aqi_val, dom, subs = calculate_us_aqi({"pm2_5": 172.0, "pm10": 241.0})
    assert aqi_val == 247
    assert dom == "pm2_5"
    assert subs["pm2_5"] == 247

    provider = OpenAQProvider(Settings(openaq_api_key="demo-openaq-key"))

    async def fake_get_json(url, headers=None, params=None):
        if url.endswith("/v3/locations"):
            return {
                "results": [
                    {
                        "id": 9901,
                        "name": "Mansa Ram Park Node",
                        "locality": "Uttam Nagar",
                        "coordinates": {"latitude": 28.621, "longitude": 77.048},
                        "sensors": [{"id": 501, "parameter": {"name": "pm25", "units": "µg/m³"}}],
                    }
                ]
            }
        return {
            "results": [
                {"sensorsId": 501, "value": 172.0, "datetime": {"utc": "2099-12-06T18:00:00Z"}}
            ]
        }

    provider.http.get_json = fake_get_json
    res = _run_sync(provider.get_location_reading(Location(city="Uttam Nagar", latitude=28.622, longitude=77.049)))
    assert res is not None
    assert res["reported_aqi"] == 247
    assert res["station"].name == "Mansa Ram Park Node (Uttam Nagar)"


def test_air_quality_service_computes_city_average_across_nearby_waqi_stations():
    from datetime import datetime, timezone
    from app.models.aqi import Location, Station
    from app.services.aqi_service import AirQualityService

    service = AirQualityService(Settings(waqi_token="demo-token"))
    nearest_result = {
        "source": "WAQI",
        "station": Station(id="1", name="Mandir Marg", latitude=28.63, longitude=77.20, source="WAQI", aqi=192),
        "reported_aqi": 192,
        "sub_indices": {"pm2_5": 192, "pm10": 126},
        "dominant_pollutant": "pm25",
        "observed_at": "2026-11-29T12:00:00+05:30",
        "retrieved_at": datetime.now(timezone.utc),
    }
    bounds_stations = [
        Station(id="1", name="Mandir Marg", latitude=28.63, longitude=77.20, source="WAQI", distance_km=2.1, aqi=192),
        Station(id="2", name="CRRI Mathura Rd", latitude=28.55, longitude=77.27, source="WAQI", distance_km=11.0, aqi=358),
        Station(id="3", name="Sonia Vihar", latitude=28.71, longitude=77.24, source="WAQI", distance_km=7.4, aqi=280),
    ]

    res = service._build_waqi_response(Location(city="Delhi", latitude=28.65, longitude=77.23), nearest_result, bounds_stations)
    assert res is not None
    assert res.aqi.value == AirQualityService._idw_aqi(bounds_stations)
    assert res.aqi.value < round((192 + 358 + 280) / 3)
    assert res.station_summary is not None
    assert res.station_summary.city_average == round((192 + 358 + 280) / 3)
    assert res.station_summary.station_count == 3
    assert res.station_summary.min_aqi == 192
    assert res.station_summary.max_aqi == 358
    assert res.station_summary.primary_station_aqi == 192
    assert res.aqi.sub_indices == {"pm2_5": 192, "pm10": 126}


def test_air_quality_service_picks_single_nearest_regional_station_beyond_city_radius():
    from datetime import datetime, timezone
    from app.models.aqi import Location, Station
    from app.services.aqi_service import AirQualityService

    service = AirQualityService(Settings(waqi_token="demo-token"))
    nearest_result = {
        "source": "WAQI",
        "station": Station(id="91", name="Urban, Chamarajanagar", latitude=11.92, longitude=76.94, source="WAQI", aqi=63),
        "reported_aqi": 63,
        "sub_indices": {"pm2_5": 63},
        "dominant_pollutant": "pm25",
        "observed_at": "2026-11-29T12:00:00+05:30",
        "retrieved_at": datetime.now(timezone.utc),
    }
    bounds_stations = [
        Station(id="12", name="Thavakkara, Kannur", latitude=11.87, longitude=75.37, source="WAQI", distance_km=82.6, aqi=101),
        Station(id="91", name="Urban, Chamarajanagar", latitude=11.92, longitude=76.94, source="WAQI", distance_km=146.5, aqi=63),
        Station(id="92", name="Corporation Ground, Thrissur", latitude=10.52, longitude=76.21, source="WAQI", distance_km=92.7, aqi=85),
    ]

    res = service._build_waqi_response(Location(city="Kozhikode", latitude=11.248, longitude=75.78), nearest_result, bounds_stations)
    assert res is not None
    assert res.station.name == "Thavakkara, Kannur"
    assert res.station.distance_km == 82.6
    assert res.aqi.value == 101
    assert res.station_summary is not None
    assert res.station_summary.station_count == 1
    assert any("82.6 km away" in w for w in res.data_quality.warnings)


def test_india_state_and_city_catalog_covers_every_state():
    from app.services.india_locations import INDIA_LOCATIONS, STATE_CITIES

    assert len(INDIA_LOCATIONS) >= 28
    for state, capital in INDIA_LOCATIONS.items():
        cities = STATE_CITIES.get(state)
        assert cities and len(cities) >= 4, f"Missing multi-city list for {state}"
        assert capital in cities


def test_air_quality_service_drops_faulty_outlier_and_prefers_12km_cluster():
    from datetime import datetime, timezone
    from app.models.aqi import Location, Station
    from app.services.aqi_service import AirQualityService

    service = AirQualityService(Settings(waqi_token="demo-token"))
    nearest_result = {
        "source": "WAQI",
        "station": Station(id="s2", name="Dwarka Sector 8", latitude=28.57, longitude=77.07, source="WAQI", aqi=216),
        "reported_aqi": 216,
        "sub_indices": {"pm2_5": 216},
        "dominant_pollutant": "pm25",
        "observed_at": "2026-12-06T22:00:00+05:30",
        "retrieved_at": datetime.now(timezone.utc),
    }
    bounds_stations = [
        Station(id="s1", name="NSIT Dwarka", latitude=28.61, longitude=77.03, source="WAQI", distance_km=2.15, aqi=2),
        Station(id="s2", name="Dwarka Sector 8", latitude=28.57, longitude=77.07, source="WAQI", distance_km=5.66, aqi=216),
        Station(id="s3", name="Mundka", latitude=28.68, longitude=77.03, source="WAQI", distance_km=6.96, aqi=249),
        Station(id="s4", name="Lodhi Road", latitude=28.59, longitude=77.22, source="WAQI", distance_km=17.3, aqi=173),
    ]

    res = service._build_waqi_response(Location(city="Uttam Nagar, Delhi", latitude=28.622, longitude=77.049), nearest_result, bounds_stations)
    assert res is not None
    assert res.station_summary is not None
    assert res.station_summary.min_aqi == 216
    assert res.station_summary.max_aqi == 249
    assert res.station_summary.station_count == 2
    assert res.station_summary.city_average == round((216 + 249) / 2)
    assert res.aqi.value == AirQualityService._idw_aqi([bounds_stations[1], bounds_stations[2]])
    assert any("anomalous" in w.lower() for w in res.data_quality.warnings)
