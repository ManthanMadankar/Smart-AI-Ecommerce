
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user
from app.models import User
from app.ai.demand_forecasting import (
    forecast_product_demand,
    forecast_all_products
)


router = APIRouter(
    prefix="/api/ai/demand-forecast",
    tags=["AI Demand Forecasting"]
)


@router.get("/")
def get_all_product_forecasts(
    forecast_days: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return forecast_all_products(
        db=db,
        forecast_days=forecast_days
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
            "message": "Product not found."
        }

    return {
        "success": True,
        "prediction_available": (
            result.get("forecast_source") != "no_sales_history"
        ),
        "forecast": result
    }
