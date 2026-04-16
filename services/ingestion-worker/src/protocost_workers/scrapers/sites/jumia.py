from collections.abc import Iterator
from decimal import Decimal
import json
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup, Tag
from protocost_shared.schemas.component import ComponentBase

from protocost_workers.scrapers.base import BaseScraper


class JumiaScraper(BaseScraper):
    vendor_slug = "jumia"
    start_url = "https://www.jumia.ug/"

    def iter_components(self) -> Iterator[ComponentBase]:
        html = self._fetch_listing_html()
        soup = BeautifulSoup(html, "lxml")
        seen_urls: set[str] = set()

        cards = soup.select("article.prd, .products article, .sku")
        for card in cards:
            component = self._component_from_card(card)
            if not component:
                continue
            if component.product_url in seen_urls:
                continue
            seen_urls.add(component.product_url)
            yield component

        for component in self._iter_jsonld_products(soup):
            if component.product_url in seen_urls:
                continue
            seen_urls.add(component.product_url)
            yield component

    def _fetch_listing_html(self) -> str:
        urls = [self.start_url, "https://jumia.ug/", "https://www.jumia.ug/"]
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
        raise RuntimeError("Unable to fetch Jumia listing page")

    def _component_from_card(self, card: Tag) -> ComponentBase | None:
        link = card.select_one("a.core[href], a[href]")
        if not link:
            return None
        href = (link.get("href") or "").strip()
        if not href:
            return None

        name = self._first_text(
            card,
            [
                "h3.name",
                ".name",
                "[data-name]",
                "h2",
                "h3",
                "a[title]",
            ],
        )
        if not name:
            name = self._clean_name(link.get("title"))
        if not name:
            name = self._clean_name(link.get_text(" ", strip=True))
        if not name:
            return None

        price_text = self._first_text(card, ["div.prc", ".price", "[data-price]"])
        if not price_text:
            price_text = self._first_attr(card, ["[data-price]"], "data-price")
        price_ugx = self._parse_price_ugx(price_text) if price_text else Decimal("0")

        image_src = self._first_attr(
            card,
            ["img[data-src]", "img[src]", "img[data-srcset]", "img[srcset]"],
            "data-src",
        )
        if not image_src:
            image_src = self._first_attr(card, ["img[src]"], "src")
        if not image_src:
            image_src = self._first_srcset(card)
        product_url = urljoin(self.start_url, href)
        inferred_category = self._infer_category(name=name, product_url=product_url, category_hint=None)
        if not self._is_relevant_maker_item(name, product_url, inferred_category):
            return None

        return ComponentBase(
            name=name,
            category=inferred_category,
            price_ugx=price_ugx or Decimal("0"),
            product_url=product_url,
            image_url=urljoin(self.start_url, image_src) if image_src else None,
            stock_status=self._detect_stock_status(card),
            vendor_slug=self.vendor_slug,
        )

    def _iter_jsonld_products(self, soup: BeautifulSoup) -> Iterator[ComponentBase]:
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
                name = self._clean_name(node.get("name"))
                product_url = str(node.get("url", "")).strip()
                image = node.get("image")
                image_url = image[0] if isinstance(image, list) and image else image

                offers = node.get("offers") or {}
                if isinstance(offers, list):
                    offers = offers[0] if offers else {}
                price_ugx = self._parse_price_ugx(str(offers.get("price", "")))
                availability = str(offers.get("availability", "")).lower()
                category = str(node.get("category", "")).strip()

                if not name or not product_url:
                    continue
                resolved_url = urljoin(self.start_url, product_url)
                inferred_category = self._infer_category(
                    name=name,
                    product_url=resolved_url,
                    category_hint=category,
                )
                if not self._is_relevant_maker_item(name, resolved_url, inferred_category):
                    continue

                yield ComponentBase(
                    name=name,
                    category=inferred_category,
                    price_ugx=price_ugx or Decimal("0"),
                    product_url=resolved_url,
                    image_url=urljoin(self.start_url, str(image_url)) if image_url else None,
                    stock_status="out_of_stock" if "outofstock" in availability else "in_stock",
                    vendor_slug=self.vendor_slug,
                )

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
            text = self._clean_name(node.get_text(" ", strip=True))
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
                return str(value).strip()
        return None

    def _first_srcset(self, parent: Tag) -> str | None:
        for selector, attr in [("img[data-srcset]", "data-srcset"), ("img[srcset]", "srcset")]:
            node = parent.select_one(selector)
            if not node:
                continue
            value = (node.get(attr) or "").strip()
            if not value:
                continue
            return value.split(",")[0].strip().split(" ")[0].strip()
        return None

    def _clean_name(self, value: object) -> str | None:
        if not value:
            return None
        text = str(value).strip()
        text = re.sub(r"\s+", " ", text)
        if not text:
            return None
        ignored = {"quick view", "add to cart", "shop now"}
        if text.lower() in ignored:
            return None
        return text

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
        if any(token in text for token in ["out of stock", "sold out", "unavailable"]):
            return "out_of_stock"
        return "in_stock"

    def _infer_category(self, name: str, product_url: str, category_hint: str | None) -> str:
        if category_hint:
            cleaned = re.sub(r"\s+", " ", category_hint).strip().lower()
            if cleaned:
                return cleaned

        # Jumia URLs often prefix slug with category, e.g. fashion-..., electronics-...
        slug = product_url.rstrip("/").split("/")[-1].lower()
        prefix = slug.split("-", 1)[0] if "-" in slug else slug
        known_prefixes = {
            "fashion",
            "beauty",
            "health",
            "grocery",
            "computing",
            "electronics",
            "phones",
            "home",
            "sporting",
            "baby",
            "garden",
            "automobile",
            "other",
        }
        if prefix in known_prefixes:
            return prefix

        haystack = f"{name} {product_url}".lower()
        if any(token in haystack for token in ["arduino", "sensor", "pcb", "module", "resistor"]):
            return "electronics-components"
        return "unknown"

    def _is_relevant_maker_item(
        self,
        name: str,
        product_url: str,
        category: str,
    ) -> bool:
        haystack = " ".join([name, product_url, category]).lower()

        maker_positive_tokens = [
            "arduino",
            "raspberry pi",
            "esp32",
            "esp8266",
            "stm32",
            "atmega",
            "pic microcontroller",
            "microcontroller",
            "development board",
            "dev board",
            "breakout board",
            "evaluation board",
            "prototype board",
            "breadboard",
            "perfboard",
            "pcb",
            "printed circuit board",
            "pcb prototyping",
            "solder",
            "soldering",
            "soldering iron",
            "flux",
            "desolder",
            "logic analyzer",
            "oscilloscope",
            "multimeter",
            "bench power supply",
            "dc power supply",
            "step down module",
            "buck converter",
            "boost converter",
            "voltage regulator",
            "mosfet",
            "transistor",
            "op amp",
            "resistor",
            "capacitor",
            "inductor",
            "diode",
            "zener",
            "relay",
            "opto",
            "crystal oscillator",
            "sensor",
            "imu",
            "accelerometer",
            "gyroscope",
            "temperature sensor",
            "humidity sensor",
            "gas sensor",
            "pressure sensor",
            "hall effect",
            "ultrasonic sensor",
            "ir sensor",
            "pir sensor",
            "rfid",
            "gps module",
            "gsm module",
            "lora",
            "bluetooth module",
            "wifi module",
            "uart",
            "spi",
            "i2c",
            "usb",
            "cable",
            "dupont",
            "jumper wire",
            "charger",
            "battery",
            "adapter",
            "module",
            "connector",
            "terminal block",
            "ic socket",
            "standoff",
            "heat shrink",
        ]
        maker_keyword_hit = any(token in haystack for token in maker_positive_tokens)

        allowed_categories = {
            "electronics",
            "computing",
            "electronics-components",
        }
        if category in allowed_categories and maker_keyword_hit:
            return True

        strict_exclusion_tokens = [
            "phone",
            "smartphone",
            "iphone",
            "android phone",
            "tablet",
            "ipad",
            "laptop",
            "notebook",
            "desktop pc",
            "gaming",
            "playstation",
            "xbox",
            "tv",
            "television",
            "soundbar",
            "speaker",
            "headphone",
            "earbud",
            "camera",
            "printer",
            "router",
            "fridge",
            "refrigerator",
            "microwave",
            "washing machine",
            "air conditioner",
            "kettle",
            "blender",
            "vacuum cleaner",
            "fashion",
            "shoe",
            "dress",
            "skirt",
            "shirt",
            "trouser",
            "baby",
            "beauty",
            "makeup",
            "fragrance",
            "grocery",
            "food",
            "beverage",
            "home decor",
            "furniture",
        ]
        if any(token in haystack for token in strict_exclusion_tokens):
            return False

        # Unknown products are dropped by default to keep results highly relevant.
        return False
