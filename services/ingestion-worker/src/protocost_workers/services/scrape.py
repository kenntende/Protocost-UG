import re
import time
from urllib.parse import quote_plus

from protocost_workers.scrapers.base import BaseScraper
from protocost_workers.scrapers.sites.bbiri import BbiriScraper
from protocost_workers.scrapers.sites.jumia import JumiaScraper

SCRAPERS: dict[str, type[BaseScraper]] = {
    "bbiri-centre": BbiriScraper,
    "jumia": JumiaScraper,
}
CACHE_TTL_SECONDS = 300
_SCRAPE_CACHE: dict[tuple[str, str, str], tuple[float, dict[str, object]]] = {}
_QUERY_STOP_WORDS = {"with", "without", "for", "and", "the", "a", "an", "of"}


def _build_vendor_search_url(vendor_slug: str, query: str) -> str | None:
    normalized_query = query.strip()
    if not normalized_query:
        return None
    encoded_query = quote_plus(normalized_query)

    if vendor_slug == "jumia":
        return f"https://www.jumia.ug/catalog/?q={encoded_query}"
    if vendor_slug == "bbiri-centre":
        # Bbiri runs on WooCommerce; product search is handled via `?s=<term>&post_type=product`.
        return f"https://www.bbiri-centre.com/?s={encoded_query}&post_type=product"
    return None


def _matches_query(component: object, query: str) -> bool:
    if not query or not query.strip():
        return True

    # Normalize punctuation so queries like "dc-dc", "3.7V", "type-c" still match.
    normalized_query = re.sub(r"[^a-z0-9]+", " ", query.lower()).strip()
    query_tokens = [token for token in normalized_query.split() if token]
    if not query_tokens:
        return True

    haystack_parts = [
        str(getattr(component, "name", "")).lower(),
        str(getattr(component, "category", "")).lower(),
        str(getattr(component, "product_url", "")).lower(),
    ]
    haystack = re.sub(r"[^a-z0-9]+", " ", " ".join(haystack_parts)).strip()
    haystack_tokens = set(token for token in haystack.split() if token)

    matched = 0
    for token in query_tokens:
        if token in haystack_tokens or token in haystack:
            matched += 1

    # For short queries keep strict behavior; for longer queries allow partial matches.
    if len(query_tokens) <= 2:
        return matched == len(query_tokens)
    if len(query_tokens) <= 4:
        return matched >= max(2, int(len(query_tokens) * 0.6))
    # Long product names often include optional wording ("with", "module", etc.).
    # Keep a minimum floor so model-like tokens can still match.
    return matched >= max(2, int(len(query_tokens) * 0.4))


def _query_variants(query: str) -> list[str]:
    normalized_query = re.sub(r"\s+", " ", query).strip()
    if not normalized_query:
        return []

    variants: list[str] = [normalized_query]
    lowered_tokens = re.findall(r"[a-z0-9]+", normalized_query.lower())

    filtered_tokens = [token for token in lowered_tokens if token not in _QUERY_STOP_WORDS]
    if filtered_tokens:
        variants.append(" ".join(filtered_tokens))

    model_tokens = [token for token in filtered_tokens if any(char.isdigit() for char in token)]
    if model_tokens:
        variants.append(" ".join(model_tokens[:4]))

    descriptive_tokens = [token for token in filtered_tokens if len(token) >= 4]
    if descriptive_tokens:
        variants.append(" ".join(descriptive_tokens[:4]))

    deduped_variants: list[str] = []
    seen: set[str] = set()
    for variant in variants:
        cleaned_variant = variant.strip()
        if not cleaned_variant:
            continue
        if cleaned_variant in seen:
            continue
        seen.add(cleaned_variant)
        deduped_variants.append(cleaned_variant)
    return deduped_variants


def scrape_vendor_once(
    vendor_slug: str,
    *,
    start_url: str | None = None,
    query: str | None = None,
) -> dict[str, object]:
    normalized_query = (query or "").strip().lower()
    effective_start_url = start_url
    if query and not effective_start_url:
        effective_start_url = _build_vendor_search_url(vendor_slug, query)

    cache_key = (vendor_slug, effective_start_url or "", normalized_query)
    now = time.time()
    cached = _SCRAPE_CACHE.get(cache_key)
    if cached:
        cached_at, payload = cached
        if now - cached_at <= CACHE_TTL_SECONDS:
            return payload
        _SCRAPE_CACHE.pop(cache_key, None)

    scraper_cls = SCRAPERS.get(vendor_slug)
    if not scraper_cls:
        return {"vendor": vendor_slug, "status": "unsupported_vendor"}

    component_list: list[object] = []
    last_error: Exception | None = None
    query_attempts = [query] if query else [None]
    if query:
        query_attempts = _query_variants(query)

    for query_attempt in query_attempts:
        scraper = scraper_cls()
        attempt_start_url = start_url or (
            _build_vendor_search_url(vendor_slug, query_attempt) if query_attempt else None
        )
        if attempt_start_url and hasattr(scraper, "start_url"):
            setattr(scraper, "start_url", attempt_start_url)
        try:
            components = list(scraper.iter_components())
        except Exception as exc:
            last_error = exc
            continue
        if query:
            components = [component for component in components if _matches_query(component, query)]
        if components:
            component_list = components
            break
        if not query:
            component_list = components
            break

    if last_error and not component_list and not query:
        return {
            "vendor": vendor_slug,
            "status": "error",
            "error_type": type(last_error).__name__,
            "error_message": str(last_error),
            "count": "0",
            "items": [],
        }

    components = component_list
    items = [component.model_dump(mode="json") for component in components]
    payload = {
        "vendor": vendor_slug,
        "status": "ok",
        "count": str(len(components)),
        "sample_name": components[0].name if components else "",
        "items": items,
    }
    _SCRAPE_CACHE[cache_key] = (now, payload)
    return payload
