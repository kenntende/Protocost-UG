from abc import ABC, abstractmethod
from collections.abc import Iterator
import time

import httpx

from protocost_shared.schemas.component import ComponentBase


class BaseScraper(ABC):
    vendor_slug: str
    timeout_seconds: float = 25.0
    max_fetch_retries: int = 3
    retry_backoff_seconds: float = 1.0

    @abstractmethod
    def iter_components(self) -> Iterator[ComponentBase]:
        raise NotImplementedError

    def fetch_html(self, url: str) -> str:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            )
        }
        last_error: Exception | None = None
        with httpx.Client(timeout=self.timeout_seconds, follow_redirects=True) as client:
            for attempt in range(1, self.max_fetch_retries + 1):
                try:
                    response = client.get(url, headers=headers)
                    response.raise_for_status()
                    return response.text
                except (httpx.ConnectError, httpx.ReadTimeout, httpx.ConnectTimeout) as exc:
                    last_error = exc
                    if attempt >= self.max_fetch_retries:
                        break
                    time.sleep(self.retry_backoff_seconds * attempt)
                    continue
                except Exception:
                    raise
        if last_error:
            raise last_error
        raise RuntimeError(f"Failed to fetch URL: {url}")
