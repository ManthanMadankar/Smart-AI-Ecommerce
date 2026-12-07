
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int
    product_name: str
    description: str | None = None
    price: Decimal
    stock_quantity: int
    sku: str
    category: str | None = None
    image_url: str | None = None
    is_active: bool | None = True
    category_id: int | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
