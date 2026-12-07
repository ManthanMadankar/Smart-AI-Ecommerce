
from pydantic import BaseModel, Field


class PaymentOrderRequest(BaseModel):
    order_id: int = Field(gt=0)


class PaymentOrderResponse(BaseModel):
    payment_id: int
    razorpay_order_id: str
    amount: int
    currency: str
    key_id: str


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PaymentStatusResponse(BaseModel):
    payment_id: int
    order_id: int
    payment_status: str
    signature_verified: bool

class PaymentRecoveryRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str