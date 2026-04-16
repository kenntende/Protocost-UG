from decimal import Decimal
from importlib import import_module
from typing import Literal
from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
import time

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from protocost_catalog_api.db import ProjectItemORM, ProjectORM, get_session

router = APIRouter()
VendorSlug = Literal["bbiri-centre", "jumia"]
VALID_VENDOR_SLUGS = {"bbiri-centre", "jumia"}
QUERY_OPTIONS_CACHE_TTL_SECONDS = 120
VENDOR_QUERY_TIMEOUT_SECONDS = 15
_QUERY_OPTIONS_CACHE: dict[str, tuple[float, list[dict[str, object]]]] = {}


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    notes: str | None = Field(default=None, max_length=500)


class ProjectItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=250)
    quantity: int = Field(default=1, ge=1)


class ProjectItemUpdateRequest(BaseModel):
    component_name: str | None = Field(default=None, min_length=1, max_length=250)
    quantity: int | None = Field(default=None, ge=1)
    vendor_slug: VendorSlug | None = None
    unit_price_ugx: Decimal | None = Field(default=None, ge=0)
    product_url: str | None = Field(default=None, min_length=1)
    image_url: str | None = None
    stock_status: str | None = None
    category: str | None = None


class BulkAddProjectItemsRequest(BaseModel):
    items: list[ProjectItemCreateRequest] = Field(min_length=1)


class AutoSelectCheapestRequest(BaseModel):
    q: str = Field(min_length=1, max_length=250)
    quantity: int = Field(default=1, ge=1)


class BulkAutoSelectCheapestRequest(BaseModel):
    components: list[AutoSelectCheapestRequest] = Field(min_length=1)


def _scrape_vendor(vendor: VendorSlug, query: str) -> dict[str, object]:
    try:
        scrape_module = import_module("protocost_workers.services.scrape")
        scrape_vendor_once = getattr(scrape_module, "scrape_vendor_once")
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=(
                "Catalog API could not import ingestion scraper. "
                "Install protocost-ingestion-worker in this runtime."
            ),
        ) from exc
    return scrape_vendor_once(vendor, query=query)


async def _project_or_404(session: AsyncSession, project_id: str) -> ProjectORM:
    result = await session.execute(
        select(ProjectORM).options(selectinload(ProjectORM.items)).where(ProjectORM.project_id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


async def _item_or_404(session: AsyncSession, project_id: str, item_id: str) -> ProjectItemORM:
    result = await session.execute(
        select(ProjectItemORM).where(
            ProjectItemORM.project_id == project_id,
            ProjectItemORM.item_id == item_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Project item not found")
    return item


def _project_totals(project: ProjectORM) -> dict[str, object]:
    total = sum((Decimal(str(item.total_price_ugx)) for item in project.items), Decimal("0"))
    return {
        "line_items": len(project.items),
        "grand_total_ugx": str(total),
    }


def _serialize_item(item: ProjectItemORM) -> dict[str, object]:
    return {
        "item_id": item.item_id,
        "component_name": item.component_name,
        "quantity": item.quantity,
        "vendor_slug": item.vendor_slug,
        "unit_price_ugx": str(item.unit_price_ugx),
        "total_price_ugx": str(item.total_price_ugx),
        "product_url": item.product_url,
        "image_url": item.image_url,
        "stock_status": item.stock_status,
        "category": item.category,
    }


def _serialize_project(project: ProjectORM) -> dict[str, object]:
    return {
        "project_id": project.project_id,
        "name": project.name,
        "notes": project.notes,
        "status": project.status,
        "items": [_serialize_item(item) for item in project.items],
    }


def _empty_vendor_payload(vendor: VendorSlug, *, status: str, detail: str) -> dict[str, object]:
    return {
        "vendor": vendor,
        "status": status,
        "detail": detail,
        "count": "0",
        "items": [],
    }


def _to_option_rows(query: str) -> list[dict[str, object]]:
    normalized_query = query.strip().lower()
    cached = _QUERY_OPTIONS_CACHE.get(normalized_query)
    now = time.time()
    if cached:
        cached_at, cached_rows = cached
        if now - cached_at <= QUERY_OPTIONS_CACHE_TTL_SECONDS:
            return cached_rows
        _QUERY_OPTIONS_CACHE.pop(normalized_query, None)

    executor = ThreadPoolExecutor(max_workers=2)
    futures = {
        "bbiri-centre": executor.submit(_scrape_vendor, "bbiri-centre", query),
        "jumia": executor.submit(_scrape_vendor, "jumia", query),
    }
    vendor_payloads: list[dict[str, object]] = []
    try:
        for vendor, future in futures.items():
            try:
                vendor_payloads.append(future.result(timeout=VENDOR_QUERY_TIMEOUT_SECONDS))
            except FutureTimeoutError:
                vendor_payloads.append(
                    _empty_vendor_payload(
                        vendor,
                        status="timeout",
                        detail=f"Timed out while searching vendor '{vendor}'",
                    )
                )
            except Exception as exc:
                vendor_payloads.append(
                    _empty_vendor_payload(
                        vendor,
                        status="error",
                        detail=str(exc),
                    )
                )
    finally:
        executor.shutdown(wait=False, cancel_futures=True)

    options: list[dict[str, object]] = []
    for vendor_payload in vendor_payloads:
        vendor = str(vendor_payload.get("vendor", ""))
        if vendor not in VALID_VENDOR_SLUGS:
            continue
        for item in vendor_payload.get("items", []):
            if not isinstance(item, dict):
                continue
            try:
                price_value = Decimal(str(item.get("price_ugx", "0")))
            except Exception:
                continue
            options.append(
                {
                    "vendor_slug": vendor,
                    "component_name": str(item.get("name", "")).strip(),
                    "category": str(item.get("category", "electronics")),
                    "unit_price_ugx": price_value,
                    "product_url": str(item.get("product_url", "")),
                    "image_url": item.get("image_url"),
                    "stock_status": str(item.get("stock_status", "unknown")),
                }
            )
    options.sort(key=lambda row: Decimal(str(row["unit_price_ugx"])))
    _QUERY_OPTIONS_CACHE[normalized_query] = (now, options)
    return options


def _create_item_orm(project_id: str, payload: ProjectItemCreateRequest) -> ProjectItemORM:
    options = _to_option_rows(payload.name)
    if not options:
        raise HTTPException(
            status_code=404,
            detail=f"No vendor options found for component '{payload.name}'",
        )
    cheapest = options[0]
    unit_price = Decimal(str(cheapest["unit_price_ugx"]))
    return ProjectItemORM(
        item_id=str(uuid4()),
        project_id=project_id,
        component_name=str(cheapest["component_name"]).strip(),
        quantity=payload.quantity,
        vendor_slug=str(cheapest["vendor_slug"]),
        unit_price_ugx=unit_price,
        total_price_ugx=unit_price * payload.quantity,
        product_url=str(cheapest["product_url"]),
        image_url=str(cheapest["image_url"]) if cheapest["image_url"] is not None else None,
        stock_status=str(cheapest["stock_status"]),
        category=str(cheapest["category"]),
    )


@router.post("/projects")
async def create_project(
    payload: ProjectCreateRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    project = ProjectORM(project_id=str(uuid4()), name=payload.name.strip(), notes=payload.notes)
    session.add(project)
    await session.commit()
    await session.refresh(project)
    await session.execute(select(ProjectORM).options(selectinload(ProjectORM.items)).where(ProjectORM.project_id == project.project_id))
    return {"status": "created", "project": _serialize_project(project)}


@router.get("/projects")
async def list_projects(session: AsyncSession = Depends(get_session)) -> dict[str, object]:
    result = await session.execute(select(ProjectORM).options(selectinload(ProjectORM.items)).order_by(ProjectORM.project_id))
    projects = result.scalars().all()
    return {
        "count": len(projects),
        "projects": [_serialize_project(project) for project in projects],
    }


@router.get("/projects/{project_id}")
async def get_project(project_id: str, session: AsyncSession = Depends(get_session)) -> dict[str, object]:
    project = await _project_or_404(session, project_id)
    return {"project": _serialize_project(project), "totals": _project_totals(project)}


@router.get("/projects/{project_id}/options")
async def get_component_options(
    project_id: str,
    q: str = Query(..., min_length=1, description="Search term, e.g. 'esp32 sensor'"),
    limit: int = Query(default=30, ge=1, le=200, description="Maximum options to return"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    raw_options = _to_option_rows(q)
    limited = raw_options[:limit]
    options = [{**row, "unit_price_ugx": str(row["unit_price_ugx"])} for row in limited]
    return {
        "project_id": project_id,
        "query": q,
        "options_count": len(options),
        "total_found": len(raw_options),
        "options": options,
    }


@router.post("/projects/{project_id}/items")
async def add_project_item(
    project_id: str,
    payload: ProjectItemCreateRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    item = _create_item_orm(project_id, payload)
    session.add(item)
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {
        "status": "item_added",
        "item": _serialize_item(item),
        "line_items": len(project.items),
        "totals": _project_totals(project),
    }


@router.post("/projects/{project_id}/items/bulk")
async def add_project_items_bulk(
    project_id: str,
    payload: BulkAddProjectItemsRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    created_items: list[ProjectItemORM] = []
    skipped_items: list[dict[str, str]] = []
    for item_payload in payload.items:
        try:
            item = _create_item_orm(project_id, item_payload)
        except HTTPException as exc:
            if exc.status_code == 404:
                skipped_items.append(
                    {
                        "name": item_payload.name,
                        "reason": str(exc.detail),
                    }
                )
                continue
            raise
        session.add(item)
        created_items.append(item)
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {
        "status": "bulk_items_processed",
        "added_count": len(created_items),
        "skipped_count": len(skipped_items),
        "skipped_items": skipped_items,
        "items": [_serialize_item(item) for item in created_items],
        "totals": _project_totals(project),
    }


@router.patch("/projects/{project_id}/items/{item_id}")
async def update_project_item(
    project_id: str,
    item_id: str,
    payload: ProjectItemUpdateRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    item = await _item_or_404(session, project_id, item_id)
    if payload.component_name is not None:
        item.component_name = payload.component_name.strip()
    if payload.quantity is not None:
        item.quantity = payload.quantity
    if payload.vendor_slug is not None:
        item.vendor_slug = payload.vendor_slug
    if payload.unit_price_ugx is not None:
        item.unit_price_ugx = payload.unit_price_ugx
    if payload.product_url is not None:
        item.product_url = payload.product_url
    if payload.image_url is not None:
        item.image_url = payload.image_url
    if payload.stock_status is not None:
        item.stock_status = payload.stock_status
    if payload.category is not None:
        item.category = payload.category
    item.total_price_ugx = Decimal(str(item.unit_price_ugx)) * item.quantity
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {"status": "item_updated", "item": _serialize_item(item), "totals": _project_totals(project)}


@router.delete("/projects/{project_id}/items/{item_id}")
async def delete_project_item(
    project_id: str,
    item_id: str,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    item = await _item_or_404(session, project_id, item_id)
    await session.delete(item)
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {
        "status": "item_deleted",
        "deleted_item_id": item_id,
        "line_items": len(project.items),
        "totals": _project_totals(project),
    }


@router.post("/projects/{project_id}/items/auto-cheapest")
async def add_cheapest_item_for_query(
    project_id: str,
    payload: AutoSelectCheapestRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    options = _to_option_rows(payload.q)
    if not options:
        raise HTTPException(status_code=404, detail="No vendor options found for query")
    cheapest = options[0]
    selected_vendor = str(cheapest["vendor_slug"])
    item = ProjectItemORM(
        item_id=str(uuid4()),
        project_id=project_id,
        component_name=str(cheapest["component_name"]),
        quantity=payload.quantity,
        vendor_slug=selected_vendor,
        unit_price_ugx=Decimal(str(cheapest["unit_price_ugx"])),
        total_price_ugx=Decimal(str(cheapest["unit_price_ugx"])) * payload.quantity,
        product_url=str(cheapest["product_url"]),
        image_url=str(cheapest["image_url"]) if cheapest["image_url"] is not None else None,
        stock_status=str(cheapest["stock_status"]),
        category=str(cheapest["category"]),
    )
    session.add(item)
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {
        "status": "cheapest_item_added",
        "query": payload.q,
        "item": _serialize_item(item),
        "totals": _project_totals(project),
    }


@router.post("/projects/{project_id}/items/auto-cheapest/bulk")
async def add_cheapest_items_bulk(
    project_id: str,
    payload: BulkAutoSelectCheapestRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    await _project_or_404(session, project_id)
    added_items: list[ProjectItemORM] = []
    skipped_queries: list[str] = []
    per_request_options: dict[str, list[dict[str, object]]] = {}
    for component_request in payload.components:
        query_key = component_request.q.strip().lower()
        options = per_request_options.get(query_key)
        if options is None:
            options = _to_option_rows(component_request.q)
            per_request_options[query_key] = options
        if not options:
            skipped_queries.append(component_request.q)
            continue
        cheapest = options[0]
        item = ProjectItemORM(
            item_id=str(uuid4()),
            project_id=project_id,
            component_name=str(cheapest["component_name"]),
            quantity=component_request.quantity,
            vendor_slug=str(cheapest["vendor_slug"]),
            unit_price_ugx=Decimal(str(cheapest["unit_price_ugx"])),
            total_price_ugx=Decimal(str(cheapest["unit_price_ugx"])) * component_request.quantity,
            product_url=str(cheapest["product_url"]),
            image_url=str(cheapest["image_url"]) if cheapest["image_url"] is not None else None,
            stock_status=str(cheapest["stock_status"]),
            category=str(cheapest["category"]),
        )
        session.add(item)
        added_items.append(item)
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {
        "status": "bulk_cheapest_completed",
        "added_count": len(added_items),
        "skipped_queries": skipped_queries,
        "items": [_serialize_item(item) for item in added_items],
        "totals": _project_totals(project),
    }


@router.patch("/projects/{project_id}/complete")
async def complete_project(
    project_id: str,
    session: AsyncSession = Depends(get_session),
) -> dict[str, object]:
    project = await _project_or_404(session, project_id)
    project.status = "completed"
    await session.commit()
    project = await _project_or_404(session, project_id)
    return {"status": "project_completed", "project_id": project_id, **_project_totals(project)}
