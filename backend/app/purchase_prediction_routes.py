
import pandas as pd

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user
from app.models import User, Order

from app.ai.purchase_prediction import (
    prepare_customer_data,
    train_purchase_model,
    VALID_ORDER_STATUSES,
    FEATURE_WINDOW_DAYS,
)


router = APIRouter(
    prefix="/api/ai/purchase-prediction",
    tags=["AI Purchase Prediction"],
)


def check_admin_access(current_user: User):
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Admin access required.",
        )


def get_current_customer_features(db):
    """
    Build current customer features using the latest available
    order date as the prediction reference date.
    """

    users = (
        db.query(User)
        .filter(User.is_active.is_(True))
        .all()
    )

    orders = (
        db.query(Order)
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES),
            Order.created_at.isnot(None),
        )
        .all()
    )

    if not users or not orders:
        return pd.DataFrame(), None

    order_df = pd.DataFrame([
        {
            "user_id": order.user_id,
            "created_at": order.created_at,
            "total_amount": float(order.total_amount or 0),
        }
        for order in orders
    ])

    order_df["created_at"] = pd.to_datetime(
        order_df["created_at"],
        utc=True,
    )

    as_of_date = order_df["created_at"].max()

    feature_start = as_of_date - pd.Timedelta(
        days=FEATURE_WINDOW_DAYS
    )

    recent_orders = order_df[
        (order_df["created_at"] > feature_start)
        & (order_df["created_at"] <= as_of_date)
    ]

    records = []

    for user in users:
        customer_orders = recent_orders[
            recent_orders["user_id"] == user.user_id
        ]

        order_count = len(customer_orders)

        total_spent = float(
            customer_orders["total_amount"].sum()
        )

        if order_count:
            last_order = customer_orders["created_at"].max()

            days_since_last_order = min(
                (as_of_date - last_order).days,
                FEATURE_WINDOW_DAYS,
            )
        else:
            days_since_last_order = FEATURE_WINDOW_DAYS

        records.append({
            "user_id": user.user_id,
            "order_count": order_count,
            "total_spent": total_spent,
            "days_since_last_order": days_since_last_order,
        })

    return pd.DataFrame(records), as_of_date


def get_validation_metrics(model):
    return getattr(model, "validation_metrics", {})


@router.get("/admin")
def predict_all_customers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Admin-only customer purchase prediction report.
    """

    check_admin_access(current_user)

    historical_data = prepare_customer_data(db)

    if historical_data.empty:
        return {
            "success": True,
            "prediction_available": False,
            "message": "Not enough historical customer data.",
            "customers": [],
        }

    model = train_purchase_model(historical_data)

    if model is None:
        return {
            "success": True,
            "prediction_available": False,
            "message": (
                "Not enough customer data or historical "
                "purchase activity to validate the model."
            ),
            "customers": [],
        }

    current_features, as_of_date = (
        get_current_customer_features(db)
    )

    if current_features.empty:
        return {
            "success": True,
            "prediction_available": False,
            "message": "No current customer features are available.",
            "customers": [],
        }

    features = [
        "order_count",
        "total_spent",
        "days_since_last_order",
    ]

    probabilities = model.predict_proba(
        current_features[features]
    )[:, 1]

    results = []

    for (_, row), probability in zip(
        current_features.iterrows(),
        probabilities,
    ):
        results.append({
            "user_id": int(row["user_id"]),
            "purchase_probability": round(
                float(probability), 4
            ),
            "prediction_period_days": 30,
            "message": "Prototype prediction; not a guarantee.",
        })

    return {
        "success": True,
        "prediction_available": True,
        "total_customers": len(results),
        "as_of_date": as_of_date.isoformat(),
        "prediction_period_days": 30,
        "validation_metrics": get_validation_metrics(model),
        "customers": results,
    }


@router.get("/me")
def predict_my_purchase(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Customer's own purchase prediction.
    """

    historical_data = prepare_customer_data(db)

    if historical_data.empty:
        return {
            "success": True,
            "prediction_available": False,
            "message": "Not enough historical customer data.",
        }

    model = train_purchase_model(historical_data)

    if model is None:
        return {
            "success": True,
            "prediction_available": False,
            "message": "Not enough data to validate a reliable model.",
        }

    current_features, as_of_date = (
        get_current_customer_features(db)
    )

    if current_features.empty:
        return {
            "success": True,
            "prediction_available": False,
            "message": "No current customer data is available.",
        }

    customer_rows = current_features[
        current_features["user_id"] == current_user.user_id
    ]

    if customer_rows.empty:
        return {
            "success": True,
            "prediction_available": False,
            "message": "No prediction data available for this customer.",
        }

    features = [
        "order_count",
        "total_spent",
        "days_since_last_order",
    ]

    probability = model.predict_proba(
        customer_rows[features]
    )[0][1]

    return {
        "success": True,
        "prediction_available": True,
        "purchase_probability": round(
            float(probability), 4
        ),
        "prediction_period_days": 30,
        "as_of_date": as_of_date.isoformat(),
        "validation_metrics": get_validation_metrics(model),
        "message": "Prototype prediction; not a guarantee.",
    }
