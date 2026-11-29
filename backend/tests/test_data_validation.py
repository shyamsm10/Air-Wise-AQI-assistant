from datetime import datetime, timezone

from app.models.aqi import PollutantReading, SourceType, DataQualityStatus
from app.services.data_validation_service import DataValidationService


def reading(pollutant: str, value: float, unit: str = "ug/m3"):
    return PollutantReading(pollutant=pollutant, concentration=value, unit=unit, observed_at=datetime.now(timezone.utc), retrieved_at=datetime.now(timezone.utc), averaging_period="24h", source="CPCB", source_type=SourceType.MONITORING_STATION)


def test_partial_when_required_pollutants_are_missing():
    status, valid, warnings = DataValidationService(90).validate_cpcb_readings([reading("pm2_5", 50), reading("no2", 50)])
    assert status == DataQualityStatus.PARTIAL
    assert len(valid) == 2
    assert warnings


def test_invalid_unit_is_rejected():
    status, valid, warnings = DataValidationService(90).validate_cpcb_readings([reading("pm2_5", 50, "ppm")])
    assert status == DataQualityStatus.UNAVAILABLE
    assert not valid
    assert "Unexpected unit" in warnings[0]
