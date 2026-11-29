"""India National AQI calculation, CPCB methodology (2014/NAQI v1).

References: CPCB "About National Air Quality Index" and "How is AQI
calculated?". Overall AQI is the maximum pollutant sub-index; it is available
only with at least three valid pollutants, including PM2.5 or PM10. Input
concentrations must already use the mandated running averages: 24 h for PM10,
PM2.5, NO2, SO2, NH3 and Pb; 8 h for CO and O3.
"""
from __future__ import annotations

from dataclasses import dataclass
from math import ceil


AQI_BANDS = ((0, 50, "Good"), (51, 100, "Satisfactory"), (101, 200, "Moderately Polluted"),
             (201, 300, "Poor"), (301, 400, "Very Poor"), (401, 500, "Severe"))

# (concentration low, high, AQI low, high). Upper open-ended rows are capped
# at 500 because CPCB NAQI is reported on a 0–500 scale.
BREAKPOINTS = {
    "pm10": ((0, 50, 0, 50), (51, 100, 51, 100), (101, 250, 101, 200), (251, 350, 201, 300), (351, 430, 301, 400), (430, float("inf"), 401, 500)),
    "pm2_5": ((0, 30, 0, 50), (31, 60, 51, 100), (61, 90, 101, 200), (91, 120, 201, 300), (121, 250, 301, 400), (250, float("inf"), 401, 500)),
    "no2": ((0, 40, 0, 50), (41, 80, 51, 100), (81, 180, 101, 200), (181, 280, 201, 300), (281, 400, 301, 400), (400, float("inf"), 401, 500)),
    "so2": ((0, 40, 0, 50), (41, 80, 51, 100), (81, 380, 101, 200), (381, 800, 201, 300), (801, 1600, 301, 400), (1600, float("inf"), 401, 500)),
    "co": ((0, 1.0, 0, 50), (1.1, 2.0, 51, 100), (2.1, 10, 101, 200), (10, 17, 201, 300), (17, 34, 301, 400), (34, float("inf"), 401, 500)),
    "o3": ((0, 50, 0, 50), (51, 100, 51, 100), (101, 168, 101, 200), (169, 208, 201, 300), (209, 748, 301, 400), (748, float("inf"), 401, 500)),
    "nh3": ((0, 200, 0, 50), (201, 400, 51, 100), (401, 800, 101, 200), (801, 1200, 201, 300), (1200, 1800, 301, 400), (1800, float("inf"), 401, 500)),
    "pb": ((0, 0.5, 0, 50), (0.5, 1.0, 51, 100), (1.1, 2.0, 101, 200), (2.1, 3.0, 201, 300), (3.1, 3.5, 301, 400), (3.5, float("inf"), 401, 500)),
}

UNITS = {"pm10": "ug/m3", "pm2_5": "ug/m3", "no2": "ug/m3", "so2": "ug/m3", "o3": "ug/m3", "nh3": "ug/m3", "pb": "ug/m3", "co": "mg/m3"}
PERIODS = {"co": "8h", "o3": "8h", "pm10": "24h", "pm2_5": "24h", "no2": "24h", "so2": "24h", "nh3": "24h", "pb": "24h"}


@dataclass(frozen=True)
class CalculationResult:
    value: int | None
    category: str | None
    dominant_pollutant: str | None
    sub_indices: dict[str, int]
    sufficient: bool
    warnings: list[str]


def pollutant_sub_index(pollutant: str, concentration: float) -> int | None:
    key = pollutant.lower().replace("pm2.5", "pm2_5").replace("pm25", "pm2_5")
    if key not in BREAKPOINTS or concentration < 0:
        return None
    for c_low, c_high, i_low, i_high in BREAKPOINTS[key]:
        if concentration <= c_high:
            if c_high == float("inf"):
                return 500
            return min(500, ceil(((i_high - i_low) / (c_high - c_low)) * (concentration - c_low) + i_low))
    return 500


def category_for(value: int) -> str:
    return next(label for low, high, label in AQI_BANDS if low <= value <= high)


def calculate_india_aqi(concentrations: dict[str, float]) -> CalculationResult:
    sub_indices = {key: index for key, value in concentrations.items() if (index := pollutant_sub_index(key, value)) is not None}
    if len(sub_indices) < 3 or not ({"pm10", "pm2_5"} & set(sub_indices)):
        return CalculationResult(None, None, None, sub_indices, False, ["CPCB AQI requires at least three valid pollutants, including PM2.5 or PM10."])
    dominant = max(sub_indices, key=sub_indices.get)
    value = sub_indices[dominant]
    return CalculationResult(value, category_for(value), dominant, sub_indices, True, [])
