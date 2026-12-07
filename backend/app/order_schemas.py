
from decimal import Decimal
from datetime import date, datetime

from pydantic import BaseModel, Field


class CheckoutRequest(BaseModel):
    shipping_address: str = Field(
        min_length=10,
        max_length=1000
    )


class OrderItemResponse(BaseModel):
    product_id: int
    product_name: str
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class OrderResponse(BaseModel):
    order_id: int
    order_number: str
    total_amount: Decimal
    order_status: str
    shipping_address: str

    # Shipment tracking details
    tracking_number: str | None = None
    delivery_partner: str | None = None
    estimated_delivery_date: date | None = None
    shipped_at: datetime | None = None
    delivered_at: datetime | None = None

    items: list[OrderItemResponse]
class ShipmentUpdateRequest(BaseModel):
    tracking_number: str = Field(min_length=1, max_length=100)
    delivery_partner: str = Field(min_length=1, max_length=100)
    estimated_delivery_date: date | None = None