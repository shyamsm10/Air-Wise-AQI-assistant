class AirWiseError(Exception):
    """Expected application-level error."""


class ProviderUnavailable(AirWiseError):
    pass


class InvalidLocation(AirWiseError):
    pass


class NotFound(AirWiseError):
    pass
