from app.calculations.cpcb_aqi import calculate_india_aqi, pollutant_sub_index


def test_cpcb_pm25_example_from_methodology():
    # CPCB's worked example: PM2.5 45 µg/m³ produces sub-index 75.
    assert pollutant_sub_index("pm2_5", 45) == 75


def test_breakpoint_boundary_is_inclusive():
    assert pollutant_sub_index("pm10", 250) == 200
    assert pollutant_sub_index("pm2_5", 120) == 300


def test_overall_aqi_is_maximum_sub_index_not_average():
    result = calculate_india_aqi({"pm2_5": 90, "pm10": 250, "no2": 180})
    assert result.sufficient is True
    assert result.value == 200
    assert result.dominant_pollutant in {"pm2_5", "pm10", "no2"}


def test_requires_three_pollutants_and_one_particulate_measurement():
    result = calculate_india_aqi({"pm2_5": 90, "no2": 180})
    assert result.sufficient is False
    assert result.value is None


def test_invalid_measurement_has_no_sub_index():
    assert pollutant_sub_index("pm2_5", -1) is None
