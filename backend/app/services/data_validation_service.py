from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.calculations.cpcb_aqi import PERIODS, UNITS
from app.models.aqi import DataQualityStatus, PollutantReading


class DataValidationService:
    def __init__(self, max_age_minutes: int) -> None:
        self.max_age = timedelta(minutes=max_age_minutes)

    def validate_cpcb_readings(self, readings: list[PollutantReading]) -> tuple[DataQualityStatus, list[PollutantReading], list[str]]:
        now = datetime.now(timezone.utc)
        valid: list[PollutantReading] = []
        warnings: list[str] = []
        seen: set[str] = set()
        for reading in readings:
            key = reading.pollutant.lower()
            if key in seen:
                warnings.append(f"Duplicate {key} reading ignored.")
                continue
            seen.add(key)
            if reading.concentration is None or reading.concentration < 0:
                warnings.append(f"Invalid {key} concentration.")
                continue
            if key not in UNITS or reading.unit.lower().replace("µ", "u") != UNITS[key]:
                warnings.append(f"Unexpected unit for {key}.")
                continue
            if reading.averaging_period and reading.averaging_period.lower() != PERIODS[key]:
                warnings.append(f"{key} does not have the CPCB-required {PERIODS[key]} average.")
                continue
            if not reading.observed_at:
                warnings.append(f"Missing timestamp for {key}.")
                continue
            observed = reading.observed_at if reading.observed_at.tzinfo else reading.observed_at.replace(tzinfo=timezone.utc)
            if now - observed > self.max_age:
                warnings.append(f"{key} reading is stale.")
                continue
            valid.append(reading)
        if not valid:
            return DataQualityStatus.UNAVAILABLE, valid, warnings
        if len(valid) < 3 or not {"pm10", "pm2_5"}.intersection({r.pollutant.lower() for r in valid}):
            return DataQualityStatus.PARTIAL, valid, warnings + ["Insufficient valid CPCB pollutants for an official AQI."]
        return DataQualityStatus.VALID, valid, warnings
