
from datetime import datetime, timedelta, timezone

from app.models import Payment, Order


HIGH_AMOUNT_THRESHOLD = 50000
REPEATED_ATTEMPT_WINDOW_MINUTES = 10
REPEATED_ATTEMPT_THRESHOLD = 3


def analyze_payment_risk(db, payment_id):

    payment = (
        db.query(Payment)
        .filter(Payment.payment_id == payment_id)
        .first()
    )

    if not payment:
        return None

    order = (
        db.query(Order)
        .filter(Order.order_id == payment.order_id)
        .first()
    )

    if not order:
        return None

    risk_score = 0
    reasons = []

    amount = float(payment.amount or 0)
    order_amount = float(order.total_amount or 0)

    # Rule 1: Unusually high transaction amount.
    if amount >= HIGH_AMOUNT_THRESHOLD:
        risk_score += 20
        reasons.append("High transaction amount")

    # Rule 2: Captured payment without verified signature.
    if (
        payment.payment_status == "captured"
        and payment.signature_verified is not True
    ):
        risk_score += 60
        reasons.append(
            "Captured payment does not have verified signature"
        )

    # Rule 3: Payment amount must match order amount.
    if abs(amount - order_amount) > 0.01:
        risk_score += 50
        reasons.append(
            "Payment amount does not match order amount"
        )

    # Rule 4: Multiple payment attempts for the same order.
    attempts = (
        db.query(Payment)
        .filter(Payment.order_id == payment.order_id)
        .all()
    )

    if len(attempts) >= REPEATED_ATTEMPT_THRESHOLD:
        risk_score += 20
        reasons.append(
            "Multiple payment attempts detected for this order"
        )

    # Rule 5: Several attempts within a short time window.
    if payment.created_at:
        payment_time = payment.created_at

        if payment_time.tzinfo is None:
            payment_time = payment_time.replace(
                tzinfo=timezone.utc
            )

        window_start = payment_time - timedelta(
            minutes=REPEATED_ATTEMPT_WINDOW_MINUTES
        )

        recent_attempts = 0

        for attempt in attempts:
            if not attempt.created_at:
                continue

            attempt_time = attempt.created_at

            if attempt_time.tzinfo is None:
                attempt_time = attempt_time.replace(
                    tzinfo=timezone.utc
                )

            if window_start <= attempt_time <= payment_time:
                recent_attempts += 1

        if recent_attempts >= REPEATED_ATTEMPT_THRESHOLD:
            risk_score += 20
            reasons.append(
                "Repeated payment attempts within 10 minutes"
            )

    risk_score = min(risk_score, 100)

    if risk_score >= 60:
        risk_level = "High"
    elif risk_score >= 30:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    return {
        "payment_id": payment.payment_id,
        "order_id": payment.order_id,
        "amount": amount,
        "payment_status": payment.payment_status,
        "signature_verified": payment.signature_verified,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "requires_review": risk_score >= 30,
        "reasons": reasons,
    }


def analyze_all_payment_risks(db):

    payments = db.query(Payment).all()

    results = []

    for payment in payments:

        result = analyze_payment_risk(
            db,
            payment.payment_id
        )

        if result:
            results.append(result)

    return {
        "success": True,
        "total_payments_analyzed": len(results),
        "flagged_payments": sum(
            1 for result in results
            if result["requires_review"]
        ),
        "results": results,
    }
