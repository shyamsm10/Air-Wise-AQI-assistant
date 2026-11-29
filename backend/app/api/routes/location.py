from fastapi import APIRouter, Depends

from app.services.container import Services, get_services

router = APIRouter(tags=["location"])


@router.get("/api/location")
async def location(latitude: float, longitude: float, services: Services = Depends(get_services)):
    """Resolve latitude and longitude into a human-readable locality."""
    return (await services.location.reverse(latitude, longitude)).model_dump()
