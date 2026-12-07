import logging
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Order,
    OrderItem,
    Payment,
    Product,
    Cart,
    CartItem
)
from app.auth.dependencies import get_current_user
from app.payment_gateway import client, RAZORPAY_KEY_ID
from app.payment_schemas import (
    PaymentOrderRequest,
    PaymentOrderResponse,
    VerifyPaymentRequest,
    PaymentRecoveryRequest
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/payments",
    tags=["Payments"]
)

@router.post("/create-order", response_model=PaymentOrderResponse)
def create_payment_order(
    request: PaymentOrderRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    order = (
        db.query(Order)
        .filter(
            Order.order_id == request.order_id,
            Order.user_id == current_user.user_id
        )
        .with_for_update()
        .first()
    )

    if not order:
        raise HTTPException(404, "Order not found")

    if order.order_status != "pending":
        raise HTTPException(400, "This order cannot be paid")

    existing_payment = db.query(Payment).filter(
        Payment.order_id == order.order_id,
        Payment.payment_status == "created",
        Payment.gateway_order_id.isnot(None)
    ).first()

    if existing_payment:
        return PaymentOrderResponse(
            payment_id=existing_payment.payment_id,
            razorpay_order_id=existing_payment.gateway_order_id,
            amount=int(Decimal(existing_payment.amount) * 100),
            currency=existing_payment.currency,
            key_id=RAZORPAY_KEY_ID
        )

    amount_paise = int(Decimal(order.total_amount) * 100)

    if amount_paise <= 0:
        raise HTTPException(400, "Invalid order amount")

    try:
        razorpay_order = client.order.create({
            "amount": amount_paise,
            "currency": "INR",
            "receipt": str(order.order_number),
            "notes": {
                "order_id": str(order.order_id),
                "user_id": str(current_user.user_id)
            }
        })

        payment = Payment(
            order_id=order.order_id,
            payment_provider="razorpay",
            gateway_order_id=razorpay_order["id"],
            amount=order.total_amount,
            currency="INR",
            payment_status="created",
            signature_verified=False
        )

        db.add(payment)
        db.commit()
        db.refresh(payment)

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            502,
            "Unable to create or save Razorpay payment order"
        )

    return PaymentOrderResponse(
        payment_id=payment.payment_id,
        razorpay_order_id=razorpay_order["id"],
        amount=amount_paise,
        currency="INR",
        key_id=RAZORPAY_KEY_ID
    )


@router.post("/verify")
def verify_payment(
    request: VerifyPaymentRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    try:
        # Lock payment record
        payment = (
            db.query(Payment)
            .filter(
                Payment.gateway_order_id == request.razorpay_order_id
            )
            .with_for_update()
            .first()
        )

        if not payment:
            raise HTTPException(
                404,
                "Payment record not found"
            )

        # Verify order ownership and lock order
        order = (
            db.query(Order)
            .filter(
                Order.order_id == payment.order_id,
                Order.user_id == current_user.user_id
            )
            .with_for_update()
            .first()
        )

        if not order:
            raise HTTPException(
                404,
                "Order not found"
            )

        # Make repeated verification requests safe
        if payment.payment_status == "captured":
            if (
                payment.gateway_payment_id
                == request.razorpay_payment_id
            ):
                return {
                    "message": "Payment already verified",
                    "payment_id": payment.payment_id,
                    "order_id": order.order_id,
                    "payment_status": payment.payment_status,
                    "signature_verified": payment.signature_verified
                }

            raise HTTPException(
                409,
                "Order already paid"
            )

        if order.order_status != "pending":
            raise HTTPException(
                400,
                "Order is not awaiting payment"
            )

        # Verify payment signature
        try:
            client.utility.verify_payment_signature({
                "razorpay_order_id": request.razorpay_order_id,
                "razorpay_payment_id": request.razorpay_payment_id,
                "razorpay_signature": request.razorpay_signature
            })

            logger.info(
                "Razorpay signature verification successful"
            )

        except Exception:
            logger.exception(
                "Razorpay signature verification failed"
            )

            raise HTTPException(
                400,
                "Razorpay signature verification failed"
            )

        # Fetch payment details
        try:
            razorpay_payment = client.payment.fetch(
                request.razorpay_payment_id
            )

            logger.info(
                "Razorpay payment details fetched successfully"
            )

        except Exception:
            logger.exception(
                "Could not fetch payment details from Razorpay"
            )

            raise HTTPException(
                503,
                "Unable to connect to Razorpay payment service"
            )

        if (
            razorpay_payment.get("order_id")
            != payment.gateway_order_id
        ):
            raise HTTPException(
                400,
                "Payment order mismatch"
            )

        expected_amount = int(
            Decimal(payment.amount) * 100
        )

        if (
            razorpay_payment.get("amount")
            != expected_amount
            or razorpay_payment.get("currency")
            != payment.currency
        ):
            raise HTTPException(
                400,
                "Payment amount or currency mismatch"
            )

        if (
            razorpay_payment.get("status")
            != "captured"
        ):
            raise HTTPException(
                400,
                "Payment has not been captured"
            )

        # Load order items
        order_items = (
            db.query(OrderItem)
            .filter(
                OrderItem.order_id == order.order_id
            )
            .order_by(OrderItem.product_id)
            .all()
        )

        if not order_items:
            raise HTTPException(
                400,
                "Order has no items"
            )

        # Lock products and check stock again
        product_ids = sorted({
            item.product_id
            for item in order_items
        })

        products = (
            db.query(Product)
            .filter(
                Product.product_id.in_(product_ids)
            )
            .order_by(Product.product_id)
            .with_for_update()
            .all()
        )

        product_map = {
            product.product_id: product
            for product in products
        }

        for item in order_items:
            product = product_map.get(
                item.product_id
            )

            if (
                not product
                or product.stock_quantity
                < item.quantity
            ):
                payment.gateway_payment_id = (
                    request.razorpay_payment_id
                )

                payment.signature_verified = True
                payment.payment_status = (
                    "captured_pending_fulfillment"
                )

                db.commit()

                raise HTTPException(
                    409,
                    "Payment was captured, but stock is insufficient. "
                    "The payment requires refund or manual resolution."
                )

        # Deduct inventory
        for item in order_items:
            product = product_map[
                item.product_id
            ]
            product.stock_quantity -= (
                item.quantity
            )

        # Remove purchased products from cart
        cart = (
            db.query(Cart)
            .filter(
                Cart.user_id
                == current_user.user_id
            )
            .with_for_update()
            .first()
        )

        if cart:
            cart_items = (
                db.query(CartItem)
                .filter(
                    CartItem.cart_id
                    == cart.cart_id
                )
                .with_for_update()
                .all()
            )

            cart_map = {
                item.product_id: item
                for item in cart_items
            }

            for order_item in order_items:
                cart_item = cart_map.get(
                    order_item.product_id
                )

                if cart_item:
                    if (
                        cart_item.quantity
                        <= order_item.quantity
                    ):
                        db.delete(cart_item)
                    else:
                        cart_item.quantity -= (
                            order_item.quantity
                        )

        # Mark payment and order paid
        payment.gateway_payment_id = (
            request.razorpay_payment_id
        )

        payment.signature_verified = True
        payment.payment_status = "captured"

        order.order_status = "paid"

        db.commit()

        db.refresh(payment)
        db.refresh(order)

        return {
            "message": "Payment verified successfully",
            "payment_id": payment.payment_id,
            "order_id": order.order_id,
            "payment_status": payment.payment_status,
            "signature_verified": payment.signature_verified
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        logger.exception(
            "Unexpected error during Razorpay payment verification"
        )

        raise HTTPException(
            500,
            "Payment verification failed. Check backend logs."
        )
@router.post("/recover-captured")
def recover_captured_payment(
    request: PaymentRecoveryRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    try:
        # Find the original local payment record
        payment = (
            db.query(Payment)
            .filter(
                Payment.gateway_order_id == request.razorpay_order_id,
                Payment.payment_provider == "razorpay"
            )
            .with_for_update()
            .first()
        )

        if not payment:
            raise HTTPException(404, "Payment record not found")

        # Verify ownership
        order = (
            db.query(Order)
            .filter(
                Order.order_id == payment.order_id,
                Order.user_id == current_user.user_id
            )
            .with_for_update()
            .first()
        )

        if not order:
            raise HTTPException(404, "Order not found")

        # Idempotency
        if payment.payment_status == "captured":
            if payment.gateway_payment_id == request.razorpay_payment_id:
                return {
                    "message": "Payment already recovered",
                    "payment_id": payment.payment_id,
                    "order_id": order.order_id,
                    "payment_status": payment.payment_status,
                    "signature_verified": payment.signature_verified
                }

            raise HTTPException(409, "Payment already recorded")

        if payment.payment_status != "created":
            raise HTTPException(409, "Payment is not eligible for recovery")

        if order.order_status != "pending":
            raise HTTPException(409, "Order is not awaiting payment")

        # Fetch payment directly from Razorpay
        razorpay_payment = client.payment.fetch(
            request.razorpay_payment_id
        )

        # Validate gateway order ID
        if razorpay_payment.get("order_id") != payment.gateway_order_id:
            raise HTTPException(400, "Razorpay order ID mismatch")

        # Validate amount and currency
        expected_amount = int(Decimal(payment.amount) * 100)

        if (
            razorpay_payment.get("amount") != expected_amount
            or razorpay_payment.get("currency") != payment.currency
        ):
            raise HTTPException(400, "Payment amount or currency mismatch")

        # Confirm actual captured status
        if razorpay_payment.get("status") != "captured":
            raise HTTPException(400, "Payment is not captured")

        # Load order items
        order_items = (
            db.query(OrderItem)
            .filter(OrderItem.order_id == order.order_id)
            .order_by(OrderItem.product_id)
            .all()
        )

        if not order_items:
            raise HTTPException(400, "Order has no items")

        # Lock products and validate stock
        product_ids = sorted({
            item.product_id for item in order_items
        })

        products = (
            db.query(Product)
            .filter(Product.product_id.in_(product_ids))
            .order_by(Product.product_id)
            .with_for_update()
            .all()
        )

        product_map = {
            product.product_id: product for product in products
        }

        for item in order_items:
            product = product_map.get(item.product_id)

            if not product or product.stock_quantity < item.quantity:
                raise HTTPException(
                    409,
                    "Payment is captured, but stock is insufficient. "
                    "Refund or manual resolution is required."
                )

        # Deduct inventory
        for item in order_items:
            product_map[item.product_id].stock_quantity -= item.quantity

        # Remove purchased quantities from the user's cart
        cart = (
            db.query(Cart)
            .filter(Cart.user_id == current_user.user_id)
            .with_for_update()
            .first()
        )

        if cart:
            cart_items = (
                db.query(CartItem)
                .filter(CartItem.cart_id == cart.cart_id)
                .with_for_update()
                .all()
            )

            cart_map = {
                item.product_id: item for item in cart_items
            }

            for order_item in order_items:
                cart_item = cart_map.get(order_item.product_id)

                if cart_item:
                    if cart_item.quantity <= order_item.quantity:
                        db.delete(cart_item)
                    else:
                        cart_item.quantity -= order_item.quantity

        # Record the captured payment
        payment.gateway_payment_id = request.razorpay_payment_id
        payment.payment_status = "captured"

        # The original checkout signature was not recovered.
        payment.signature_verified = False

        order.order_status = "paid"

        db.commit()

        return {
            "message": "Captured payment successfully reconciled",
            "payment_id": payment.payment_id,
            "order_id": order.order_id,
            "payment_status": payment.payment_status,
            "order_status": order.order_status,
            "signature_verified": payment.signature_verified
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        logger.exception("Captured payment recovery failed")
        raise HTTPException(
            500,
            "Payment recovery failed. Check backend logs."
        )