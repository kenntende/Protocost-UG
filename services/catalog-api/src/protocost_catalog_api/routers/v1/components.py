from importlib import import_module
from typing import Literal
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, Query

router = APIRouter()
VendorSlug = Literal["bbiri-centre", "jumia"]


def _run_scrape(
    vendor: VendorSlug,
    start_url: str | None = None,
    query: str | None = None,
) -> dict[str, object]:
    try:
        scrape_module = import_module("protocost_workers.services.scrape")
        scrape_vendor_once = getattr(scrape_module, "scrape_vendor_once")
    except Exception as exc:
        return {
            "vendor": vendor,
            "status": "error",
            "error_type": type(exc).__name__,
            "error_message": (
                "Catalog API could not import ingestion scraper. "
                "Install protocost-ingestion-worker in this runtime."
            ),
            "count": "0",
            "items": [],
        }
    return scrape_vendor_once(vendor, start_url=start_url, query=query)


@router.get("/")
def list_components(
    vendor: VendorSlug | None = Query(
        default=None,
        description="Optional vendor scrape passthrough (bbiri-centre, jumia)",
    ),
    url: str | None = Query(
        default=None,
        description="Optional vendor start URL override, for debugging",
    ),
    q: str | None = Query(
        default=None,
        description="Optional search query, e.g. 'esp32 sensor'",
    ),
) -> dict[str, object]:
    if vendor:
        return _run_scrape(vendor, start_url=url, query=q)
    return {
        "detail": "Pass vendor query param to run a live scrape.",
        "example": "/v1/components?vendor=bbiri-centre",
    }


@router.get("/compare")
def compare_across_vendors(
    q: str | None = Query(default=None),
) -> dict[str, object]:
    bbiri_vendor: VendorSlug = "bbiri-centre"
    jumia_vendor: VendorSlug = "jumia"
    with ThreadPoolExecutor(max_workers=2) as executor:
        bbiri_future = executor.submit(_run_scrape, bbiri_vendor, None, q)
        jumia_future = executor.submit(_run_scrape, jumia_vendor, None, q)
        bbiri_payload = bbiri_future.result()
        jumia_payload = jumia_future.result()
    return {
        "vendors": [bbiri_vendor, jumia_vendor],
        "query": q,
        bbiri_vendor: bbiri_payload,
        jumia_vendor: jumia_payload,
    }


@router.get("/scrape")
def scrape_components(
    vendor: VendorSlug = Query(
        default="bbiri-centre",
        description="Vendor slug to scrape",
    ),
    url: str | None = Query(
        default=None,
        description="Optional vendor start URL override, for debugging",
    ),
    q: str | None = Query(
        default=None,
        description="Optional search query, e.g. 'esp32 sensor'",
    ),
) -> dict[str, object]:
    return _run_scrape(vendor, start_url=url, query=q)


@router.get("/search")
def search_components_by_vendor(
    vendor_slug: VendorSlug = Query(
        ...,
        description="Selected vendor slug to search in (bbiri-centre, jumia)",
    ),
    q: str = Query(
        ...,
        min_length=1,
        description="Search query, e.g. 'esp32 sensor'",
    ),
) -> dict[str, object]:
    return _run_scrape(vendor_slug, query=q)
