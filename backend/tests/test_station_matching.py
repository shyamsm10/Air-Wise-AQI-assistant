from app.utils_geo import haversine_km


def test_haversine_returns_zero_for_the_same_coordinate():
    assert haversine_km(28.6139, 77.2090, 28.6139, 77.2090) == 0


def test_haversine_calculates_real_world_distance():
    # One degree of latitude is approximately 111 km.
    assert 110 < haversine_km(28.0, 77.0, 29.0, 77.0) < 112
