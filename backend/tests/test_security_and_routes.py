from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import Settings
from app.core.exceptions import InvalidLocation
from app.main import SECURITY_HEADERS, app, apply_security_headers
from app.models.aqi import DataQualityStatus, Location, PollutantReading, SourceType
from app.providers.openmeteo import OpenMeteoProvider
from app.providers.waqi import WAQIProvider
from app.services.data_validation_service import DataValidationService
from app.services.guidance_service import deterministic_guidance, routine
from app.services.location_service import LocationService


def _step(coro):
    """Run a single-suspension coroutine without needing ProactorEventLoop socketpair."""
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    finally:
        coro.close()


def test_app_security_headers_and_cors_are_configured():
    assert SECURITY_HEADERS["X-Content-Type-Options"] == "nosniff"
    assert SECURITY_HEADERS["X-Frame-Options"] == "SAMEORIGIN"
    assert SECURITY_HEADERS["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "geolocation=(self)" in SECURITY_HEADERS["Permissions-Policy"]

    class DummyResponse:
        def __init__(self):
            self.headers = {}

    async def fake_next(_req):
        return DummyResponse()

    resp = _step(apply_security_headers(None, fake_next))
    for key, val in SECURITY_HEADERS.items():
        assert resp.headers[key] == val

    cors = [m for m in app.user_middleware if "CORSMiddleware" in str(m.cls)]
    assert len(cors) == 1
    assert "*" not in cors[0].kwargs.get("allow_methods", [])


def test_location_validate_coordinates_rejects_out_of_range():
    LocationService.validate_coordinates(28.61, 77.20)
    with pytest.raises(InvalidLocation):
        LocationService.validate_coordinates(95.0, 77.20)
    with pytest.raises(InvalidLocation):
        LocationService.validate_coordinates(28.61, 185.0)


def test_waqi_bounds_filters_invalid_and_sorts_by_distance():
    provider = WAQIProvider(Settings(waqi_token="demo-token"))

    async def fake_get_json(_url, params=None):
        return {
            "status": "ok",
            "data": [
                {"uid": "10", "aqi": "210", "lat": 28.70, "lon": 77.25, "station": {"name": "Farther"}},
                {"uid": "11", "aqi": "-", "lat": 28.65, "lon": 77.23, "station": {"name": "DashInvalid"}},
                {"uid": "12", "aqi": "999", "lat": 28.65, "lon": 77.23, "station": {"name": "TooHigh"}},
                {"uid": "13", "aqi": "165", "lat": 28.652, "lon": 77.232, "station": {"name": "Closest"}},
            ],
        }

    provider.http.get_json = fake_get_json
    stations = _step(provider.get_nearby_bounds_stations(Location(city="Delhi", latitude=28.65, longitude=77.23)))
    assert len(stations) == 2
    assert [s.name for s in stations] == ["Closest", "Farther"]
    assert stations[0].aqi == 165
    assert stations[1].aqi == 210


def test_waqi_location_reading_parses_sub_indices():
    provider = WAQIProvider(Settings(waqi_token="demo-token"))

    async def fake_get_json(_url, params=None):
        return {
            "status": "ok",
            "data": {
                "idx": 2554,
                "aqi": "188",
                "dominentpol": "pm25",
                "city": {"name": "Mandir Marg, Delhi", "geo": [28.6341, 77.2005]},
                "iaqi": {"pm25": {"v": 188}, "pm10": {"v": 115}, "no2": {"v": 36.2}},
                "time": {"iso": "2026-11-29T12:00:00+05:30"},
            },
        }

    provider.http.get_json = fake_get_json
    res = _step(provider.get_location_reading(Location(city="Delhi", latitude=28.65, longitude=77.23)))
    assert res["reported_aqi"] == 188
    assert res["sub_indices"] == {"pm2_5": 188, "pm10": 115, "no2": 36}
    assert res["station"].name == "Mandir Marg, Delhi"


def test_openmeteo_normalizes_pollutants_and_forecast():
    provider = OpenMeteoProvider(Settings())

    async def fake_get_json(_url, params=None):
        if "hourly" in (params or {}):
            return {"hourly": {"time": ["2026-11-29T12:00"], "us_aqi": [180]}}
        return {
            "current": {
                "time": "2026-11-29T12:00",
                "us_aqi": 190.4,
                "pm2_5": 95.2,
                "nitrogen_dioxide": 42.1,
            }
        }

    provider.http.get_json = fake_get_json
    reading = _step(provider.get_location_reading(Location(city="Delhi", latitude=28.65, longitude=77.23)))
    assert reading["reported_aqi"] == 190
    by_name = {r.pollutant: r.concentration for r in reading["pollutants"]}
    assert by_name == {"pm2_5": 95.2, "no2": 42.1}

    fc = _step(provider.get_forecast(Location(city="Delhi", latitude=28.65, longitude=77.23)))
    assert fc["available"] is True
    assert fc["hourly"]["us_aqi"] == [180]


def test_data_validation_rejects_stale_duplicate_and_negative():
    validator = DataValidationService(max_age_minutes=90)
    fresh = datetime.now(timezone.utc) - timedelta(minutes=10)
    stale = datetime.now(timezone.utc) - timedelta(minutes=150)

    readings = [
        PollutantReading(pollutant="pm2_5", concentration=110.0, unit="ug/m3", observed_at=fresh, retrieved_at=fresh, averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION),
        PollutantReading(pollutant="pm2_5", concentration=90.0, unit="ug/m3", observed_at=fresh, retrieved_at=fresh, averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION),
        PollutantReading(pollutant="pm10", concentration=180.0, unit="ug/m3", observed_at=fresh, retrieved_at=fresh, averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION),
        PollutantReading(pollutant="no2", concentration=45.0, unit="ug/m3", observed_at=stale, retrieved_at=fresh, averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION),
        PollutantReading(pollutant="so2", concentration=-5.0, unit="ug/m3", observed_at=fresh, retrieved_at=fresh, averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION),
    ]

    status, valid, warnings = validator.validate_cpcb_readings(readings)
    assert status == DataQualityStatus.PARTIAL
    assert len(valid) == 2
    assert any("Duplicate pm2_5" in w for w in warnings)
    assert any("stale" in w for w in warnings)
    assert any("Invalid so2" in w for w in warnings)


def test_guidance_presets_and_question_focus_branches():
    from app.models.aqi import AQIResponse, AQIValue, DataQuality

    now = datetime.now(timezone.utc)
    aqi = AQIResponse(
        location=Location(city="Delhi", latitude=28.65, longitude=77.23),
        aqi=AQIValue(value=245, standard="WAQI_SOURCE_REPORTED"),
        data_quality=DataQuality(status=DataQualityStatus.PARTIAL, source="WAQI", source_type=SourceType.MONITORING_STATION, retrieved_at=now),
    )
    weather = {"temperature": 22, "humidity": 50, "wind_speed": 6, "condition": "Haze"}

    for hh in ("family", "sensitive", "older_adults", "commuter", "remote"):
        for cm in ("car", "two_wheeler", "transit_walk", "mixed"):
            plan = routine(aqi, weather, household=hh, commute_mode=cm, has_purifier=True)
            assert len(plan["steps"]) == 4

    vent = deterministic_guidance(aqi, weather, question="Should we open windows to ventilate indoors?")
    mask = deterministic_guidance(aqi, weather, question="Should kids wear N95 mask on school walk?")
    assert "closed during peak haze" in vent
    assert "N95" in mask


def test_waqi_bounds_expands_radius_when_local_missing():
    provider = WAQIProvider(Settings(waqi_token="demo-token"))
    calls = []

    async def fake_get_json(_url, params=None):
        calls.append(params["latlng"])
        if len(calls) == 1:
            return {"status": "ok", "data": []}
        return {
            "status": "ok",
            "data": [
                {"uid": "82", "aqi": "101", "lat": 11.874, "lon": 75.37, "station": {"name": "Thavakkara, Kannur"}},
            ],
        }

    provider.http.get_json = fake_get_json
    stations = _step(provider.get_nearby_bounds_stations(Location(city="Kozhikode", latitude=11.248, longitude=75.78)))
    assert len(calls) == 2
    assert len(stations) == 1
    assert stations[0].name == "Thavakkara, Kannur"


def test_waqi_get_stations_includes_offline_city_station():
    provider = WAQIProvider(Settings(waqi_token="demo-token"))

    async def fake_get_json(url, params=None):
        if "/search/" in url:
            return {
                "status": "ok",
                "data": [
                    {
                        "uid": 12822,
                        "aqi": "-",
                        "station": {"name": "Palayam, Kozhikode, India", "geo": [11.249, 75.784]},
                    }
                ],
            }
        return {
            "status": "ok",
            "data": [
                {"uid": "82", "aqi": "101", "lat": 11.874, "lon": 75.37, "station": {"name": "Thavakkara, Kannur"}},
            ],
        }

    provider.http.get_json = fake_get_json
    stations = _step(provider.get_stations(Location(city="Kozhikode", latitude=11.248, longitude=75.78)))
    names = [s.name for s in stations]
    assert "Palayam, Kozhikode, India" in names
    assert "Thavakkara, Kannur" in names
    palayam = next(s for s in stations if s.id == "12822")
    assert palayam.available is False
    assert palayam.aqi is None


def test_location_service_resolves_locality_comma_query_and_suburb_reverse():
    ls = LocationService()

    async def fake_get_json(url, params=None, headers=None):
        if "nominatim" in url and "search" in url:
            return [
                {
                    "lat": "28.6219",
                    "lon": "77.0495",
                    "name": "Uttam Nagar",
                    "address": {"suburb": "Uttam Nagar", "city": "Delhi", "state": "Delhi", "country": "India"},
                }
            ]
        if "nominatim" in url and "reverse" in url:
            return {
                "address": {"suburb": "Uttam Nagar", "city": "Delhi", "state": "Delhi", "country": "India"},
            }
        return {"results": []}

    ls.http.get_json = fake_get_json
    loc = _step(ls.geocode("Uttam Nagar,New delhi"))
    assert loc.city == "Uttam Nagar, Delhi"
    assert round(loc.latitude, 3) == 28.622

    rev = _step(ls.reverse(28.6219, 77.0495))
    assert rev.city == "Uttam Nagar, Delhi"
