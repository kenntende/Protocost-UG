import logging

from fastapi import FastAPI

from protocost_catalog_api.db import init_db
from protocost_catalog_api.routers import health
from protocost_catalog_api.routers.v1 import router as v1_router

logger = logging.getLogger(__name__)

app = FastAPI(title="ProtoCost Catalog API", version="0.1.0")
app.include_router(health.router)
app.include_router(v1_router, prefix="/v1")


@app.on_event("startup")
async def on_startup() -> None:
    try:
        await init_db()
    except Exception:
        # Keep API booting so non-DB endpoints remain available.
        logger.exception("Database initialization failed. Check DATABASE_URL and postgres availability.")


@app.get("/")
def root() -> dict[str, str]:
    return {"service": "catalog-api", "docs": "/docs"}
