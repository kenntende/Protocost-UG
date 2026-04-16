from fastapi import APIRouter

from protocost_catalog_api.routers.v1 import bom, components

router = APIRouter()
router.include_router(components.router, prefix="/components", tags=["components"])
router.include_router(bom.router, prefix="/bom", tags=["bom"])
