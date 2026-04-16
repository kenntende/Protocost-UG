from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, HttpUrl


class ComponentBase(BaseModel):
    id: UUID | None = None
    name: str
    category: str
    price_ugx: Decimal
    product_url: HttpUrl
    image_url: HttpUrl | None = None
    stock_status: str
    vendor_slug: str
