"""US EPA AQI sub-index calculation using 2024 PM2.5 breakpoints and standard pollutant curves."""
from __future__ import annotations

US_BREAKPOINTS = {
    "pm2_5": (
        (0.0, 9.0, 0, 50),
        (9.1, 35.4, 51, 100),
        (35.5, 55.4, 101, 150),
        (55.5, 125.4, 151, 200),
        (125.5, 225.4, 201, 300),
        (225.5, 325.4, 301, 400),
        (325.5, 500.4, 401, 500),
    ),
    "pm10": (
        (0.0, 54.0, 0, 50),
        (55.0, 154.0, 51, 100),
        (155.0, 254.0, 101, 150),
        (255.0, 354.0, 151, 200),
        (355.0, 424.0, 201, 300),
        (425.0, 504.0, 301, 400),
        (505.0, 604.0, 401, 500),
    ),
}


def us_sub_index(pollutant: str, concentration: float) -> int | None:
    """Compute a 0-500 US EPA AQI sub-index for a particulate concentration in ug/m3."""
    key = pollutant.lower().replace("pm2.5", "pm2_5").replace("pm25", "pm2_5")
    table = US_BREAKPOINTS.get(key)
    if not table or concentration < 0:
        return None
    for c_low, c_high, i_low, i_high in table:
        if concentration <= c_high:
            return min(500, round(((i_high - i_low) / (c_high - c_low)) * (concentration - c_low) + i_low))
    return 500


def calculate_us_aqi(concentrations: dict[str, float]) -> tuple[int | None, str | None, dict[str, int]]:
    """Return (overall_us_aqi, dominant_pollutant, sub_indices) from ug/m3 concentrations."""
    sub_indices: dict[str, int] = {}
    for key, val in concentrations.items():
        idx = us_sub_index(key, val)
        if idx is not None:
            norm = key.lower().replace("pm2.5", "pm2_5").replace("pm25", "pm2_5")
            sub_indices[norm] = idx
    if not sub_indices:
        return None, None, {}
    dominant = max(sub_indices, key=sub_indices.get)
    return sub_indices[dominant], dominant, sub_indices
