from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import logging
import statistics

from app.calculations.cpcb_aqi import calculate_india_aqi
from app.core.config import Settings
from app.models.aqi import (
    AQIResponse,
    AQIValue,
    DataQuality,
    DataQualityStatus,
    Location,
    SourceType,
    Station,
    StationSpread,
)
from app.providers.cpcb import CPCBProvider
from app.providers.openaq import OpenAQProvider
from app.providers.openmeteo import OpenMeteoProvider
from app.providers.waqi import WAQIProvider
from app.services.cache_service import cache
from app.services.data_validation_service import DataValidationService
from app.utils_geo import haversine_km

logger = logging.getLogger(__name__)


class AirQualityService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.cpcb = CPCBProvider(settings)
        self.openaq = OpenAQProvider(settings)
        self.waqi = WAQIProvider(settings)
        self.openmeteo = OpenMeteoProvider(settings)
        self.validator = DataValidationService(settings.station_max_age_minutes)

    async def for_location(self, location: Location, force: bool = False) -> AQIResponse:
        key = f"aqi:v2:{location.latitude:.4f}:{location.longitude:.4f}"
        response, metadata = await cache.get_or_load(
            key,
            self.settings.cache_aqi_seconds,
            lambda: self._load(location),
            force,
            encode=lambda item: item.model_dump(mode="json"),
            decode=AQIResponse.model_validate,
        )
        return response.model_copy(update={"cache": metadata})

    async def _load(self, location: Location) -> AQIResponse:
        official = await self._official_cpcb(location)
        if official:
            return official

        openaq = await self._openaq(location)
        estimate = await self._estimate(location)

        if openaq and openaq.data_quality.status != DataQualityStatus.STALE:
            return self._attach_estimate(openaq, estimate)

        waqi = await self._waqi(location)
        if waqi:
            return self._attach_estimate(waqi, estimate)

        if openaq:
            return self._attach_estimate(openaq, estimate)
        return estimate

    @staticmethod
    def _attach_estimate(response: AQIResponse, estimate: AQIResponse) -> AQIResponse:
        response.alternatives = [estimate.data_quality]
        if response.station_summary is not None:
            response.station_summary = response.station_summary.model_copy(
                update={"local_estimate_aqi": estimate.aqi.value}
            )
        return response

    async def _openaq(self, location: Location) -> AQIResponse | None:
        if not self.openaq.enabled:
            return None
        try:
            result = await self.openaq.get_location_reading(location)
        except Exception as error:
            logger.warning("openaq_lookup_failed error=%s", type(error).__name__)
            return None
        if not result:
            return None

        station: Station = result["station"]
        observed: datetime | None = result.get("observed_at")
        value = result["reported_aqi"]
        status = (
            DataQualityStatus.STALE
            if observed and (datetime.now(timezone.utc) - observed).total_seconds() > self.settings.station_max_age_minutes * 60
            else DataQualityStatus.PARTIAL
        )
        warnings = ["OpenAQ aggregates CPCB reference monitors and community sensors; US EPA PM scale is used for real-time alignment."]
        if station.distance_km and station.distance_km > self.settings.station_max_preferred_distance_km:
            warnings.append(f"Nearest OpenAQ station is {station.distance_km} km away.")

        return AQIResponse(
            location=location,
            aqi=AQIValue(
                value=value,
                standard="US_EPA_AQI_2024",
                dominant_pollutant=result.get("dominant_pollutant"),
                sub_indices=result.get("sub_indices") or {},
            ),
            station=station,
            station_summary=StationSpread(
                station_count=1,
                city_average=value,
                city_median=value,
                min_aqi=value,
                max_aqi=value,
                primary_station_aqi=value,
                radius_km=max(12.0, station.distance_km or 12.0),
            ),
            pollutants=result.get("pollutants") or [],
            data_quality=DataQuality(
                status=status,
                source="OpenAQ",
                source_type=SourceType.MONITORING_STATION,
                observed_at=observed,
                retrieved_at=result["retrieved_at"],
                warnings=warnings,
            ),
        )

    async def _official_cpcb(self, location: Location) -> AQIResponse | None:
        try:
            stations = await self.cpcb.get_stations(location)
        except Exception as error:
            logger.warning("cpcb_station_lookup_failed error=%s", type(error).__name__)
            return None
        candidates = []
        for station in stations:
            distance = haversine_km(location.latitude, location.longitude, station.latitude, station.longitude)
            candidates.append(station.model_copy(update={"distance_km": round(distance, 2)}))
        candidates.sort(key=lambda station: station.distance_km or float("inf"))
        for station in candidates:
            if not station.available or (station.distance_km or float("inf")) > self.settings.station_max_acceptable_distance_km:
                continue
            try:
                readings = await self.cpcb.get_station_readings(station)
            except Exception as error:
                logger.warning("cpcb_readings_failed station=%s error=%s", station.id, type(error).__name__)
                continue
            status, valid, warnings = self.validator.validate_cpcb_readings(readings)
            concentrations = {reading.pollutant.lower(): reading.concentration for reading in valid if reading.concentration is not None}
            calculation = calculate_india_aqi(concentrations)
            if status == DataQualityStatus.VALID and calculation.sufficient:
                observed_at = max(reading.observed_at for reading in valid if reading.observed_at)
                return AQIResponse(
                    location=location,
                    aqi=AQIValue(
                        value=calculation.value,
                        standard="INDIA_CPCB",
                        category=calculation.category,
                        dominant_pollutant=calculation.dominant_pollutant,
                        sub_indices=calculation.sub_indices,
                    ),
                    station=station,
                    pollutants=valid,
                    data_quality=DataQuality(
                        status=status,
                        source="CPCB",
                        source_type=SourceType.MONITORING_STATION,
                        observed_at=observed_at,
                        retrieved_at=datetime.now(timezone.utc),
                        warnings=warnings,
                    ),
                )
        return None

    async def _waqi(self, location: Location) -> AQIResponse | None:
        if not self.waqi.token:
            return None
        nearest_task = self.waqi.get_location_reading(location)
        bounds_task = self.waqi.get_nearby_bounds_stations(location)
        nearest_res, bounds_res = await asyncio.gather(nearest_task, bounds_task, return_exceptions=True)

        if isinstance(nearest_res, Exception):
            logger.warning("waqi_lookup_failed error=%s", type(nearest_res).__name__)
            result = None
        else:
            result = nearest_res

        nearby_stations: list[Station] = [] if isinstance(bounds_res, Exception) else (bounds_res or [])
        return self._build_waqi_response(location, result, nearby_stations)

    @staticmethod
    def _idw_aqi(stations: list[Station]) -> int:
        """Compute inverse-distance weighted AQI prioritizing the closest valid monitors."""
        weighted_sum = 0.0
        weight_total = 0.0
        for st in stations:
            if st.aqi is None:
                continue
            d = max(st.distance_km if st.distance_km is not None else 1.0, 0.5)
            w = 1.0 / (d ** 1.5)
            weighted_sum += st.aqi * w
            weight_total += w
        return round(weighted_sum / weight_total)

    @staticmethod
    def _filter_valid_stations(stations: list[Station]) -> tuple[list[Station], list[Station]]:
        """Drop isolated near-zero/faulty sensor spikes when local neighbors show significant pollution."""
        active = [st for st in stations if st.aqi is not None]
        if len(active) < 3:
            return active, []
        med = statistics.median(st.aqi for st in active if st.aqi is not None)
        if med < 50:
            return active, []
        min_plausible = max(15, round(med * 0.25))
        valid = [st for st in active if st.aqi is not None and st.aqi >= min_plausible]
        outliers = [st for st in active if st.aqi is not None and st.aqi < min_plausible]
        return (valid or active), (outliers if valid else [])

    def _build_waqi_response(
        self,
        location: Location,
        result: dict | None,
        nearby_stations: list[Station],
    ) -> AQIResponse | None:
        if (not result or result.get("reported_aqi") is None) and not nearby_stations:
            return None

        if result and result.get("station"):
            station: Station = result["station"]
            station = station.model_copy(
                update={
                    "aqi": result.get("reported_aqi"),
                    "distance_km": round(
                        haversine_km(location.latitude, location.longitude, station.latitude, station.longitude), 2
                    ),
                }
            )
            primary_aqi = result.get("reported_aqi")
            observed = _parse_time(result.get("observed_at"))
            retrieved = result["retrieved_at"]
            sub_indices = result.get("sub_indices") or {}
            dominant = result.get("dominant_pollutant")
        else:
            active_nearby = [st for st in nearby_stations if st.aqi is not None]
            if not active_nearby:
                return None
            station = min(active_nearby, key=lambda st: st.distance_km if st.distance_km is not None else float("inf"))
            primary_aqi = station.aqi
            observed = None
            retrieved = datetime.now(timezone.utc)
            sub_indices = {}
            dominant = None

        valid_nearby, outliers = self._filter_valid_stations(nearby_stations)
        outlier_ids = {st.id for st in outliers}
        if primary_aqi is None or station.id in outlier_ids:
            fallback_pool = valid_nearby or [st for st in nearby_stations if st.aqi is not None]
            if not fallback_pool:
                return None
            station = min(fallback_pool, key=lambda st: st.distance_km if st.distance_km is not None else float("inf"))
            primary_aqi = station.aqi
            observed = None
            sub_indices = {}
            dominant = None

        local_cluster = [st for st in valid_nearby if (st.distance_km or 0) <= 12.0]
        in_city = local_cluster if len(local_cluster) >= 2 else [st for st in valid_nearby if (st.distance_km or 0) <= 28.0]
        cluster_radius = 12.0 if len(local_cluster) >= 2 else 28.0
        if len(in_city) >= 2:
            station_values = [st.aqi for st in in_city if st.aqi is not None]
            city_avg = round(sum(station_values) / len(station_values))
            city_med = round(statistics.median(station_values))
            min_aqi = min(station_values)
            max_aqi = max(station_values)
            effective_aqi = self._idw_aqi(in_city)
            summary = StationSpread(
                station_count=len(station_values),
                city_average=city_avg,
                city_median=city_med,
                min_aqi=min_aqi,
                max_aqi=max_aqi,
                primary_station_aqi=primary_aqi,
                radius_km=cluster_radius,
            )
            warnings = [
                f"Distance-weighted AQI ({effective_aqi}) across {len(station_values)} WAQI stations within {int(cluster_radius)} km "
                f"(spread {min_aqi}–{max_aqi}; nearest station {station.name} is {primary_aqi} AQI).",
                "WAQI is supplementary; its source-reported index is not asserted to be CPCB NAQI.",
            ]
        else:
            candidates = list(valid_nearby)
            if primary_aqi is not None:
                candidates.append(station)
            if not candidates:
                return None
            closest = min(candidates, key=lambda st: st.distance_km if st.distance_km is not None else float("inf"))
            if closest.id != station.id:
                station = closest
                primary_aqi = closest.aqi
                observed = None
                sub_indices = {}
                dominant = None
            effective_aqi = primary_aqi
            summary = StationSpread(
                station_count=1,
                city_average=primary_aqi,
                city_median=primary_aqi,
                min_aqi=primary_aqi,
                max_aqi=primary_aqi,
                primary_station_aqi=primary_aqi,
                radius_km=max(28.0, station.distance_km or 28.0),
            )
            warnings = ["WAQI is supplementary; its source-reported index is not asserted to be CPCB NAQI."]

        if outliers:
            warnings.append(
                f"Excluded {len(outliers)} anomalous low station reading ({outliers[0].name}: {outliers[0].aqi} AQI)."
            )

        if station.distance_km and station.distance_km > self.settings.station_max_preferred_distance_km:
            warnings.append(f"Nearest available WAQI station is {station.distance_km} km away.")

        status = (
            DataQualityStatus.STALE
            if observed and (datetime.now(timezone.utc) - observed).total_seconds() > self.settings.station_max_age_minutes * 60
            else DataQualityStatus.PARTIAL
        )

        return AQIResponse(
            location=location,
            aqi=AQIValue(
                value=effective_aqi,
                standard="WAQI_SOURCE_REPORTED",
                dominant_pollutant=dominant,
                sub_indices=sub_indices,
            ),
            station=station,
            station_summary=summary,
            data_quality=DataQuality(
                status=status,
                source="WAQI",
                source_type=SourceType.MONITORING_STATION,
                observed_at=observed,
                retrieved_at=retrieved,
                warnings=warnings,
            ),
        )

    async def _estimate(self, location: Location) -> AQIResponse:
        try:
            result = await self.openmeteo.get_location_reading(location)
        except Exception as error:
            return AQIResponse(
                location=location,
                aqi=AQIValue(value=None, standard="UNAVAILABLE"),
                data_quality=DataQuality(
                    status=DataQualityStatus.UNAVAILABLE,
                    source="Open-Meteo",
                    source_type=SourceType.MODEL_ESTIMATE,
                    retrieved_at=datetime.now(timezone.utc),
                    warnings=[f"No station or model data is currently available ({type(error).__name__})."],
                ),
            )
        return AQIResponse(
            location=location,
            aqi=AQIValue(value=result.get("reported_aqi"), standard="US_EPA_AQI_MODEL"),
            pollutants=result["pollutants"],
            data_quality=DataQuality(
                status=DataQualityStatus.ESTIMATED,
                source="Open-Meteo",
                source_type=SourceType.MODEL_ESTIMATE,
                observed_at=_parse_time(result.get("observed_at")),
                retrieved_at=result["retrieved_at"],
                warnings=["This is a model estimate, not an official CPCB monitoring-station AQI."],
            ),
        )


def _parse_time(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return result if result.tzinfo else result.replace(tzinfo=timezone.utc)
    except ValueError:
        return None
