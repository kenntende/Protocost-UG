from collections.abc import Iterator
from decimal import Decimal
import json
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup, Tag

from protocost_shared.schemas.component import ComponentBase

from protocost_workers.scrapers.base import BaseScraper


class BbiriScraper(BaseScraper):
    vendor_slug = "bbiri-centre"
    start_url = "https://www.bbiri-centre.com/shop/"

    def iter_components(self) -> Iterator[ComponentBase]:
        html = self._fetch_listing_html()
        soup = BeautifulSoup(html, "lxml")
        cards = soup.select("li.product, div.product, article.product")
        seen_urls: set[str] = set()
        self._price_cache: dict[str, Decimal] = {}
        self._image_cache: dict[str, str | None] = {}

        for card in cards:
            component = self._component_from_card(card)
            if component:
                seen_urls.add(component.product_url)
                yield component

        # Fallback for themes where products are embedded as JSON-LD only.
        for component in self._iter_jsonld_products(soup):
            if component.product_url in seen_urls:
                continue
            seen_urls.add(component.product_url)
            yield component

        # Wix-like storefront fallback where product cards are not rendered server-side.
        for component in self._iter_wix_product_links(soup):
            if component.product_url in seen_urls:
                continue
            seen_urls.add(component.product_url)
            yield component

    def _fetch_listing_html(self) -> str:
        urls = [self.start_url, "https://bbiri-centre.com/shop/", "https://www.bbiri-centre.com/shop/"]
        seen: set[str] = set()
        last_error: Exception | None = None
        for url in urls:
            if url in seen:
                continue
            seen.add(url)
            try:
                self.start_url = url
                return self.fetch_html(url)
            except Exception as exc:
                last_error = exc
                continue
        if last_error:
            raise last_error
        raise RuntimeError("Unable to fetch Bbiri listing page")

    def _component_from_card(self, card: Tag) -> ComponentBase | None:
        name = self._first_text(
            card,
            [
                ".woocommerce-loop-product__title",
                ".product-title",
                ".product-name",
                "h2",
                "h3",
                "a[title]",
            ],
        )
        product_href = self._first_attr(card, ["a[href]"], "href")
        price_text = self._first_text(
            card,
            [
                ".price",
                ".woocommerce-Price-amount",
                "[data-price]",
            ],
        )
        if not price_text:
            price_text = self._first_attr(card, ["[data-price]"], "data-price")
        image_src = self._first_attr(card, ["img[src]", "img[data-src]"], "src")
        if not image_src:
            image_src = self._first_attr(card, ["img[data-src]"], "data-src")

        if not name or not product_href:
            return None

        price_ugx = self._parse_price_ugx(price_text) if price_text else Decimal("0")

        return ComponentBase(
            name=name,
            category="electronics",
            price_ugx=price_ugx or Decimal("0"),
            product_url=urljoin(self.start_url, product_href),
            image_url=urljoin(self.start_url, image_src) if image_src else None,
            stock_status=self._detect_stock_status(card),
            vendor_slug=self.vendor_slug,
        )

    def _iter_jsonld_products(self, soup: BeautifulSoup) -> Iterator[ComponentBase]:
        scripts = soup.select('script[type="application/ld+json"]')
        for script in scripts:
            raw = script.string or script.get_text(strip=True)
            if not raw:
                continue
            try:
                parsed = json.loads(raw)
            except Exception:
                continue

            for node in self._walk_json(parsed):
                if not isinstance(node, dict):
                    continue
                if node.get("@type") != "Product":
                    continue
                name = str(node.get("name", "")).strip()
                product_url = str(node.get("url", "")).strip()
                image = node.get("image")
                image_url = image[0] if isinstance(image, list) and image else image

                offers = node.get("offers") or {}
                if isinstance(offers, list):
                    offers = offers[0] if offers else {}
                price_ugx = self._parse_price_ugx(str(offers.get("price", "")))
                availability = str(offers.get("availability", "")).lower()

                if not name or not product_url:
                    continue

                yield ComponentBase(
                    name=name,
                    category="electronics",
                    price_ugx=price_ugx or Decimal("0"),
                    product_url=urljoin(self.start_url, product_url),
                    image_url=urljoin(self.start_url, image_url) if image_url else None,
                    stock_status="out_of_stock" if "outofstock" in availability else "in_stock",
                    vendor_slug=self.vendor_slug,
                )

    def _iter_wix_product_links(self, soup: BeautifulSoup) -> Iterator[ComponentBase]:
        for anchor in soup.select('a[href*="/product-page/"]'):
            href = (anchor.get("href") or "").strip()
            if not href:
                continue

            raw_text = anchor.get_text(" ", strip=True)

            container_text = anchor.parent.get_text(" ", strip=True) if anchor.parent else ""
            price_source = raw_text or container_text
            price_match = re.search(r"Price\s*UGX\s*([0-9][0-9,\.]*)", price_source, flags=re.IGNORECASE)
            price_ugx = Decimal("0")
            if price_match:
                parsed_price = self._parse_price_ugx(price_match.group(1))
                if parsed_price is not None:
                    price_ugx = parsed_price
                name = (price_source[: price_match.start()]).strip()
            else:
                name = raw_text.strip()

            name = self._clean_candidate_name(name)
            if not name:
                name = self._clean_candidate_name(anchor.get("title"))
            if not name:
                name = self._clean_candidate_name(anchor.get("aria-label"))
            if not name and container_text:
                before_price = re.split(r"Price\s*UGX", container_text, flags=re.IGNORECASE)[0]
                name = self._clean_candidate_name(before_price)
            if not name:
                name = self._name_from_href(href)

            if not name:
                continue

            product_url = urljoin(self.start_url, href)
            if price_ugx == Decimal("0"):
                fetched_price = self._fetch_price_from_product_page(product_url)
                if fetched_price is not None:
                    price_ugx = fetched_price
            image_url = self._extract_image_from_anchor(anchor)
            if not image_url:
                image_url = self._fetch_image_from_product_page(product_url)

            parent_text = (anchor.parent.get_text(" ", strip=True).lower() if anchor.parent else "").lower()
            stock_status = "out_of_stock" if "out of stock" in parent_text else "in_stock"

            yield ComponentBase(
                name=name,
                category="electronics",
                price_ugx=price_ugx,
                product_url=product_url,
                image_url=image_url,
                stock_status=stock_status,
                vendor_slug=self.vendor_slug,
            )

    def _clean_candidate_name(self, value: object) -> str | None:
        if not value:
            return None
        text = str(value).strip()
        if not text:
            return None

        # Remove common storefront CTA labels accidentally captured with names.
        text = re.sub(r"^\s*quick\s+view\s+", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s+add\s+to\s+cart\s*$", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            return None

        lowered = text.lower()
        ignored_labels = {
            "quick view",
            "view details",
            "details",
            "add to cart",
            "shop now",
        }
        if lowered in ignored_labels:
            return None
        return text

    def _name_from_href(self, href: str) -> str | None:
        slug = href.rstrip("/").split("/")[-1]
        if not slug or slug == "product-page":
            return None
        slug = slug.replace("-", " ").replace("_", " ").strip()
        slug = re.sub(r"\s+", " ", slug)
        return slug.title() if slug else None

    def _fetch_price_from_product_page(self, product_url: str) -> Decimal | None:
        if product_url in self._price_cache:
            return self._price_cache[product_url]
        try:
            html = self.fetch_html(product_url)
            soup = BeautifulSoup(html, "lxml")

            for script in soup.select('script[type="application/ld+json"]'):
                raw = script.string or script.get_text(strip=True)
                if not raw:
                    continue
                try:
                    parsed = json.loads(raw)
                except Exception:
                    continue
                for node in self._walk_json(parsed):
                    if not isinstance(node, dict):
                        continue
                    if node.get("@type") != "Product":
                        continue
                    offers = node.get("offers") or {}
                    if isinstance(offers, list):
                        offers = offers[0] if offers else {}
                    parsed_price = self._parse_price_ugx(str(offers.get("price", "")))
                    if parsed_price is not None:
                        self._price_cache[product_url] = parsed_price
                        return parsed_price

            for selector in [
                '[data-hook="product-price"]',
                '[data-hook="formatted-primary-price"]',
                ".product-price",
                ".price",
            ]:
                node = soup.select_one(selector)
                if not node:
                    continue
                parsed_price = self._parse_price_ugx(node.get_text(" ", strip=True))
                if parsed_price is not None:
                    self._price_cache[product_url] = parsed_price
                    return parsed_price

            text = soup.get_text(" ", strip=True)
            match = re.search(r"Price\s*UGX\s*([0-9][0-9,\.]*)", text, flags=re.IGNORECASE)
            if match:
                parsed_price = self._parse_price_ugx(match.group(1))
                if parsed_price is not None:
                    self._price_cache[product_url] = parsed_price
                    return parsed_price
        except Exception:
            pass

        self._price_cache[product_url] = Decimal("0")
        return None

    def _extract_image_from_anchor(self, anchor: Tag) -> str | None:
        for selector, attr in [
            ("img[src]", "src"),
            ("img[data-src]", "data-src"),
            ("img[srcset]", "srcset"),
            ("img[data-srcset]", "data-srcset"),
        ]:
            node = anchor.select_one(selector)
            if not node and anchor.parent:
                node = anchor.parent.select_one(selector)
            if not node:
                continue
            value = (node.get(attr) or "").strip()
            if not value:
                continue
            if attr in {"srcset", "data-srcset"}:
                value = value.split(",")[0].strip().split(" ")[0].strip()
            if value:
                return urljoin(self.start_url, value)
        return None

    def _fetch_image_from_product_page(self, product_url: str) -> str | None:
        if product_url in self._image_cache:
            return self._image_cache[product_url]
        try:
            html = self.fetch_html(product_url)
            soup = BeautifulSoup(html, "lxml")

            for script in soup.select('script[type="application/ld+json"]'):
                raw = script.string or script.get_text(strip=True)
                if not raw:
                    continue
                try:
                    parsed = json.loads(raw)
                except Exception:
                    continue
                for node in self._walk_json(parsed):
                    if not isinstance(node, dict):
                        continue
                    if node.get("@type") != "Product":
                        continue
                    image = node.get("image")
                    if isinstance(image, list) and image:
                        image = image[0]
                    if image:
                        resolved = urljoin(self.start_url, str(image))
                        self._image_cache[product_url] = resolved
                        return resolved

            for selector, attr in [
                ('meta[property="og:image"]', "content"),
                ('meta[name="twitter:image"]', "content"),
                ('[data-hook="product-image"] img[src]', "src"),
                (".product-image img[src]", "src"),
                ("img[src]", "src"),
            ]:
                node = soup.select_one(selector)
                if not node:
                    continue
                value = (node.get(attr) or "").strip()
                if value:
                    resolved = urljoin(self.start_url, value)
                    self._image_cache[product_url] = resolved
                    return resolved
        except Exception:
            pass

        self._image_cache[product_url] = None
        return None

    def _walk_json(self, value: object) -> Iterator[object]:
        if isinstance(value, dict):
            yield value
            for nested in value.values():
                yield from self._walk_json(nested)
        elif isinstance(value, list):
            for nested in value:
                yield from self._walk_json(nested)

    def _first_text(self, parent: Tag, selectors: list[str]) -> str | None:
        for selector in selectors:
            node = parent.select_one(selector)
            if not node:
                continue
            text = node.get_text(" ", strip=True)
            if text:
                return text
        return None

    def _first_attr(self, parent: Tag, selectors: list[str], attr: str) -> str | None:
        for selector in selectors:
            node = parent.select_one(selector)
            if not node:
                continue
            value = node.get(attr)
            if value:
                return value.strip()
        return None

    def _parse_price_ugx(self, raw_price: str) -> Decimal | None:
        cleaned = re.sub(r"[^0-9.,]", "", raw_price)
        if not cleaned:
            return None

        normalized = cleaned.replace(",", "")
        if normalized.count(".") > 1:
            normalized = normalized.replace(".", "")
        try:
            return Decimal(normalized)
        except Exception:
            return None

    def _detect_stock_status(self, parent: Tag) -> str:
        text = parent.get_text(" ", strip=True).lower()
        if "out of stock" in text or "sold out" in text:
            return "out_of_stock"
        return "in_stock"
