
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user

from app.ai.sales_history import (
    get_sales_summary,
    get_product_sales_history,
    get_daily_sales_history
)

router = APIRouter(
    prefix="/api/sales-history",
    tags=["Sales History"]
)


def check_admin(current_user):
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Admin access required."
        )


@router.get("/admin")
def sales_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    check_admin(current_user)

    return {
        "success": True,
        "summary": get_sales_summary(db),
        "products": get_product_sales_history(db),
        "daily_sales": get_daily_sales_history(db)
    }
