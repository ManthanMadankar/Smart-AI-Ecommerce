import uuid
from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Cart,
    CartItem,
    Product,
    Order,
    OrderItem,
)
from app.auth.dependencies import get_current_user
from app.order_schemas import (
    CheckoutRequest,
    OrderResponse,
    ShipmentUpdateRequest,
)

router = APIRouter(
    prefix="/api/orders",
    tags=["Orders"],
)


class OrderStatusUpdate(BaseModel):
    order_status: str


@router.post("/checkout", response_model=OrderResponse)
def checkout(
    request: CheckoutRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    try:
        cart = (
            db.query(Cart)
            .filter(Cart.user_id == current_user.user_id)
            .with_for_update()
            .first()
        )

        if not cart:
            raise HTTPException(
                status_code=400,
                detail="Shopping cart is empty",
            )

        cart_items = (
            db.query(CartItem)
            .filter(CartItem.cart_id == cart.cart_id)
            .with_for_update()
            .all()
        )

        if not cart_items:
            raise HTTPException(
                status_code=400,
                detail="Shopping cart is empty",
            )

        product_ids = sorted({item.product_id for item in cart_items})

        products = (
            db.query(Product)
            .filter(Product.product_id.in_(product_ids))
            .order_by(Product.product_id)
            .with_for_update()
            .all()
        )

        product_map = {product.product_id: product for product in products}

        total_amount = Decimal("0.00")
        order_items_data = []

        for cart_item in cart_items:
            product = product_map.get(cart_item.product_id)

            if not product or not product.is_active:
                raise HTTPException(
                    status_code=400,
                    detail=f"Product {cart_item.product_id} is unavailable",
                )

            if product.stock_quantity < cart_item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.product_name}",
                )

            unit_price = Decimal(product.price)
            subtotal = unit_price * cart_item.quantity
            total_amount += subtotal

            order_items_data.append(
                {
                    "product_id": product.product_id,
                    "product_name": product.product_name,
                    "quantity": cart_item.quantity,
                    "unit_price": unit_price,
                    "subtotal": subtotal,
                }
            )
        total_amount += Decimal("60.00")
        order = Order(
            user_id=current_user.user_id,
            order_number=f"SA-{uuid.uuid4().hex[:12].upper()}",
            total_amount=total_amount,
            order_status="pending",
            shipping_address=request.shipping_address.strip(),
        )

        db.add(order)
        db.flush()

        response_items = []

        for item_data in order_items_data:
            order_item = OrderItem(
                order_id=order.order_id,
                product_id=item_data["product_id"],
                product_name=item_data["product_name"],
                quantity=item_data["quantity"],
                unit_price=item_data["unit_price"],
                subtotal=item_data["subtotal"],
            )

            db.add(order_item)

            response_items.append(
                {
                    "product_id": item_data["product_id"],
                    "product_name": item_data["product_name"],
                    "quantity": item_data["quantity"],
                    "unit_price": item_data["unit_price"],
                    "subtotal": item_data["subtotal"],
                }
            )

        # Stock deduction and cart clearing happen only
        # after successful payment verification.

        db.commit()
        db.refresh(order)

        return {
            "order_id": order.order_id,
            "order_number": order.order_number,
            "total_amount": order.total_amount,
            "order_status": order.order_status,
            "shipping_address": order.shipping_address,
            "tracking_number": order.tracking_number,
            "delivery_partner": order.delivery_partner,
            "estimated_delivery_date": order.estimated_delivery_date,
            "shipped_at": order.shipped_at,
            "delivered_at": order.delivered_at,
            "items": response_items,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Checkout failed. Please try again.",
        )


@router.get("/", response_model=list[OrderResponse])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.user_id)
        .order_by(Order.created_at.desc())
        .all()
    )

    result = []

    for order in orders:
        items = db.query(OrderItem).filter(OrderItem.order_id == order.order_id).all()

        result.append(
            {
                "order_id": order.order_id,
                "order_number": order.order_number,
                "total_amount": order.total_amount,
                "order_status": order.order_status,
                "shipping_address": order.shipping_address,
                "tracking_number": order.tracking_number,
                "delivery_partner": order.delivery_partner,
                "estimated_delivery_date": order.estimated_delivery_date,
                "shipped_at": order.shipped_at,
                "delivered_at": order.delivered_at,
                "items": [
                    {
                        "product_id": item.product_id,
                        "product_name": item.product_name,
                        "quantity": item.quantity,
                        "unit_price": item.unit_price,
                        "subtotal": item.subtotal,
                    }
                    for item in items
                ],
            }
        )

    return result


@router.get("/{order_id}", response_model=OrderResponse)
def get_order_details(
    order_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    order = (
        db.query(Order)
        .filter(
            Order.order_id == order_id,
            Order.user_id == current_user.user_id,
        )
        .first()
    )

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    items = db.query(OrderItem).filter(OrderItem.order_id == order.order_id).all()

    return {
        "order_id": order.order_id,
        "order_number": order.order_number,
        "total_amount": order.total_amount,
        "order_status": order.order_status,
        "shipping_address": order.shipping_address,
        "tracking_number": order.tracking_number,
        "delivery_partner": order.delivery_partner,
        "estimated_delivery_date": order.estimated_delivery_date,
        "shipped_at": order.shipped_at,
        "delivered_at": order.delivered_at,
        "items": [
            {
                "product_id": item.product_id,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "subtotal": item.subtotal,
            }
            for item in items
        ],
    }


@router.patch("/{order_id}/status")
def update_order_status(
    order_id: int,
    request: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # Only admin can update order status.
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Only administrators can update order status",
        )

    allowed_transitions = {
        "pending": ["processing"],
        "paid": ["processing"],
        "confirmed": ["processing"],
        "processing": ["shipped"],
        "shipped": ["delivered"],
    }

    new_status = request.order_status.strip().lower()

    order = db.query(Order).filter(Order.order_id == order_id).with_for_update().first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    # Allow safe repeat requests.
    if (order.order_status or "").strip().lower() == new_status:
        return {
            "message": "Order already has this status",
            "order_id": order.order_id,
            "order_status": order.order_status,
        }

    current_status = (order.order_status or "").strip().lower()
    valid_next_statuses = allowed_transitions.get(current_status, [])

    if new_status not in valid_next_statuses:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Cannot change order status from "
                f"{order.order_status} to {new_status}"
            ),
        )

    try:
        order.order_status = new_status

        # Record shipment and delivery timestamps.
        if new_status == "shipped" and order.shipped_at is None:
            order.shipped_at = datetime.now(timezone.utc)

        if new_status == "delivered" and order.delivered_at is None:
            order.delivered_at = datetime.now(timezone.utc)

        db.commit()
        db.refresh(order)

        return {
            "message": "Order status updated successfully",
            "order_id": order.order_id,
            "order_status": order.order_status,
            "shipped_at": order.shipped_at,
            "delivered_at": order.delivered_at,
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update order status",
        )


@router.patch("/{order_id}/shipment")
def update_shipment_details(
    order_id: int,
    shipment_data: ShipmentUpdateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # Only admin can update shipment details.
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Only admins can update shipment details",
        )

    order = db.query(Order).filter(Order.order_id == order_id).with_for_update().first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    if order.order_status not in ["processing", "shipped"]:
        raise HTTPException(
            status_code=400,
            detail=(
                "Shipment details can only be updated "
                "for processing or shipped orders"
            ),
        )

    tracking_number = shipment_data.tracking_number.strip()
    delivery_partner = shipment_data.delivery_partner.strip()

    if not tracking_number or not delivery_partner:
        raise HTTPException(
            status_code=400,
            detail="Tracking number and delivery partner cannot be empty",
        )

    try:
        order.tracking_number = tracking_number
        order.delivery_partner = delivery_partner
        order.estimated_delivery_date = shipment_data.estimated_delivery_date

        db.commit()
        db.refresh(order)

        return {
            "message": "Shipment details updated successfully",
            "order_id": order.order_id,
            "tracking_number": order.tracking_number,
            "delivery_partner": order.delivery_partner,
            "estimated_delivery_date": order.estimated_delivery_date,
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update shipment details",
        )


@router.get("/admin/all", response_model=list[OrderResponse])
def get_all_orders_admin(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # Only admins can view all customer orders.
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Only administrators can view all orders",
        )

    orders = db.query(Order).order_by(Order.created_at.desc()).all()

    result = []

    for order in orders:
        items = db.query(OrderItem).filter(OrderItem.order_id == order.order_id).all()

        result.append(
            {
                "order_id": order.order_id,
                "order_number": order.order_number,
                "total_amount": order.total_amount,
                "order_status": order.order_status,
                "shipping_address": order.shipping_address,
                "tracking_number": order.tracking_number,
                "delivery_partner": order.delivery_partner,
                "estimated_delivery_date": order.estimated_delivery_date,
                "shipped_at": order.shipped_at,
                "delivered_at": order.delivered_at,
                "items": [
                    {
                        "product_id": item.product_id,
                        "product_name": item.product_name,
                        "quantity": item.quantity,
                        "unit_price": item.unit_price,
                        "subtotal": item.subtotal,
                    }
                    for item in items
                ],
            }
        )

    return result
