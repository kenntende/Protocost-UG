from protocost_workers.celery_app import celery_app
from protocost_workers.services.scrape import scrape_vendor_once


@celery_app.task(name="ingestion.scrape_vendor")
def scrape_vendor(vendor_slug: str) -> dict[str, object]:
    return scrape_vendor_once(vendor_slug)
