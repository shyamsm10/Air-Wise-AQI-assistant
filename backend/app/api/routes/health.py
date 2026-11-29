from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/api/health")
def health():
    """Return service liveness and architecture metadata."""
    return {"status": "ok", "service": "AirWise", "architecture": "source-aware-v2"}
