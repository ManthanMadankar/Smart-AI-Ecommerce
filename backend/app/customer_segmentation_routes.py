
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user
from app.models import User
from app.ai.customer_segmentation import segment_customers


router = APIRouter(
    prefix="/api/ai/customer-segmentation",
    tags=["AI Customer Segmentation"]
)


@router.get("/admin")
def get_customer_segments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Customer purchase information is restricted to admins.
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required."
        )

    result = segment_customers(db)

    return result
