from __future__ import annotations

from functools import lru_cache
from pathlib import Path
import os

from pydantic import BaseModel


class Settings(BaseModel):
    environment: str = "development"
    waqi_token: str = ""
    openaq_api_key: str = ""
    openweather_api_key: str = ""
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    # This must point to an authorized, documented CPCB integration. AirWise
    # deliberately does not scrape the CPCB dashboard or invent an endpoint.
    cpcb_api_base_url: str = ""
    cpcb_api_token: str = ""
    redis_url: str = ""
    request_timeout_seconds: float = 12.0
    station_max_preferred_distance_km: float = 15.0
    station_max_acceptable_distance_km: float = 50.0
    station_max_age_minutes: int = 90
    cache_aqi_seconds: int = 60
    cache_station_seconds: int = 86400
    cache_weather_seconds: int = 300


def _load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" not in line or line.lstrip().startswith("#"):
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


@lru_cache
def get_settings() -> Settings:
    root = Path(__file__).resolve().parents[3]
    _load_env_file(root / ".env")
    _load_env_file(root / "backend" / ".env")
    return Settings(
        environment=os.getenv("AIRWISE_ENV", "development"),
        waqi_token=os.getenv("WAQI_API_TOKEN", ""),
        openaq_api_key=os.getenv("OPENAQ_API_KEY", ""),
        openweather_api_key=os.getenv("OPENWEATHER_API_KEY", ""),
        groq_api_key=os.getenv("GROQ_API_KEY", ""),
        groq_model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        cpcb_api_base_url=os.getenv("CPCB_API_BASE_URL", "").rstrip("/"),
        cpcb_api_token=os.getenv("CPCB_API_TOKEN", ""),
        redis_url=os.getenv("REDIS_URL", ""),
    )
