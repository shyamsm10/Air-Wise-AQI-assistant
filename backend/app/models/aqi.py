from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class DataQualityStatus(str, Enum):
    VALID = "VALID"
    STALE = "STALE"
    PARTIAL = "PARTIAL"
    UNAVAILABLE = "UNAVAILABLE"
    INVALID = "INVALID"
    ESTIMATED = "ESTIMATED"


class SourceType(str, Enum):
    MONITORING_STATION = "monitoring_station"
    MODEL_ESTIMATE = "model_estimate"


class Location(BaseModel):
    city: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    state: str | None = None
    country: str = "India"


class Station(BaseModel):
    id: str
    name: str
    latitude: float
    longitude: float
    source: str
    distance_km: float | None = None
    available: bool = True
    aqi: int | None = None


class StationSpread(BaseModel):
    station_count: int = 1
    city_average: int | None = None
    city_median: int | None = None
    min_aqi: int | None = None
    max_aqi: int | None = None
    primary_station_aqi: int | None = None
    radius_km: float | None = None
    local_estimate_aqi: int | None = None


class PollutantReading(BaseModel):
    pollutant: str
    concentration: float | None = None
    unit: str
    observed_at: datetime | None = None
    retrieved_at: datetime
    averaging_period: str | None = None
    source: str
    source_type: SourceType
    station_id: str | None = None
    station_name: str | None = None
    aqi_standard: str | None = None
    raw: dict[str, Any] | None = None


class AQIValue(BaseModel):
    value: int | None = Field(default=None, ge=0, le=500)
    standard: str
    category: str | None = None
    dominant_pollutant: str | None = None
    sub_indices: dict[str, int] = Field(default_factory=dict)


class CacheMetadata(BaseModel):
    hit: bool = False
    cached_at: datetime | None = None
    expires_at: datetime | None = None
    is_stale: bool = False


class DataQuality(BaseModel):
    status: DataQualityStatus
    source: str
    source_type: SourceType
    observed_at: datetime | None = None
    retrieved_at: datetime
    warnings: list[str] = Field(default_factory=list)


class AQIResponse(BaseModel):
    location: Location
    aqi: AQIValue
    station: Station | None = None
    station_summary: StationSpread | None = None
    pollutants: list[PollutantReading] = Field(default_factory=list)
    data_quality: DataQuality
    cache: CacheMetadata = Field(default_factory=CacheMetadata)
    alternatives: list[DataQuality] = Field(default_factory=list)
