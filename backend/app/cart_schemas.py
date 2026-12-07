
from decimal import Decimal

from pydantic import BaseModel, Field


class AddToCartRequest(BaseModel):
    product_id: int
    quantity: int = Field(default=1, ge=1)


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(ge=1)


class CartItemResponse(BaseModel):
    cart_item_id: int
    product_id: int
    product_name: str
    price: Decimal
    quantity: int
    subtotal: Decimal
    image_url: str | None = None


class CartResponse(BaseModel):
    items: list[CartItemResponse]
    total_items: int
    total_amount: Decimal
