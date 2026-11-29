from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import aqi, explorer, guidance, health, location, weather
from app.core.exceptions import AirWiseError, InvalidLocation, NotFound, ProviderUnavailable
from app.core.logging import configure_logging

configure_logging()
app = FastAPI(title="AirWise API", version="2.0.0", description="Source-aware Indian air-quality and weather API")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(AirWiseError)
async def airwise_error(_: Request, error: AirWiseError):
    status = 404 if isinstance(error, (InvalidLocation, NotFound)) else 503 if isinstance(error, ProviderUnavailable) else 400
    return JSONResponse(status_code=status, content={"detail": str(error)})


for router in (health.router, location.router, aqi.router, weather.router, explorer.router, guidance.router):
    app.include_router(router)


ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def frontend(path: str):
        candidate = DIST / path
        if path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")
