# AirWise air-quality methodology

## Version

`2026-11 source-aware architecture, CPCB NAQI method v1`

## Source precedence

1. **CPCB:** only through an authorized, configured integration. AirWise uses verified station concentrations and the CPCB National AQI calculation. It does not scrape an undocumented dashboard endpoint.
2. **WAQI:** supplementary nearest-station data. Its reported index is retained as `WAQI_SOURCE_REPORTED` and is never labelled as a CPCB National AQI.
3. **Open-Meteo:** atmospheric model estimate. Its `us_aqi` is returned as `US_EPA_AQI_MODEL`, separate from official station observations.

## CPCB National AQI calculation

The calculation follows CPCB's [About National Air Quality Index](https://www.cpcb.nic.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg) and [How is AQI calculated?](https://www.cpcb.nic.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvSG93X0FRSV9DYWxjdWxhdGVkLnBkZg%3D%3D) documents.

- PM10, PM2.5, NO2, SO2, NH3 and Pb require a 24-hour average; CO and O3 require an 8-hour average.
- Each pollutant produces a linear sub-index based on CPCB health breakpoints.
- The overall AQI is the maximum valid sub-index. It is never an average of sub-indices.
- At least three valid pollutants are required, with PM2.5 or PM10 among them. Otherwise the CPCB AQI is marked unavailable or partial.

## Data quality

`VALID`, `STALE`, `PARTIAL`, `UNAVAILABLE`, `INVALID`, and `ESTIMATED` are explicit response states. The API reports cache status, data source, observation timestamp, station distance, and warnings. Model estimates and source-reported external indices are never silently converted to CPCB AQI.
