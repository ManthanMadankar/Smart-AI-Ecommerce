
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user
from app.models import User
from app.ai.demand_forecasting import forecast_product_demand


router = APIRouter(
    prefix="/api/ai/demand-forecast",
    tags=["AI Demand Forecasting"]
)


@router.get("/{product_id}")
def get_product_demand_forecast(
    product_id: int,
    forecast_days: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = forecast_product_demand(
        db=db,
        product_id=product_id,
        forecast_days=forecast_days
    )

    if result is None:
        return {
            "success": True,
            "prediction_available": False,
            "message": (
                "Not enough historical sales data "
                "to forecast this product yet."
            )
        }

    return {
        "success": True,
        "prediction_available": True,
        "forecast": result
    }
