
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user
from app.models import User
from app.ai.fraud_detection import (
    analyze_all_payment_risks,
    analyze_payment_risk,
)

router = APIRouter(
    prefix="/api/ai/fraud-detection",
    tags=["AI Fraud Detection"]
)


def check_fraud_access(current_user: User):
    # Admin, finance admin, and fraud analyst roles only.
    if current_user.role_id not in [2, 3, 4]:
        raise HTTPException(
            status_code=403,
            detail="Fraud detection access denied."
        )


@router.get("/admin")
def get_all_payment_risks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    check_fraud_access(current_user)

    return analyze_all_payment_risks(db)


@router.get("/payments/{payment_id}")
def get_payment_risk(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    check_fraud_access(current_user)

    result = analyze_payment_risk(db, payment_id)

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Payment not found."
        )

    return {
        "success": True,
        "result": result
    }
