
import pandas as pd

from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

from app.models import Order, OrderItem, Product


# Forecast configuration
MIN_HISTORY_DAYS = 1
MIN_SALES_DAYS = 1
VALIDATION_DAYS = 7

VALID_ORDER_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered"
]


def prepare_demand_data(db):
    """
    Collect genuine daily product sales from confirmed orders.
    """

    rows = (
        db.query(
            Order.created_at,
            OrderItem.product_id,
            OrderItem.product_name,
            OrderItem.quantity
        )
        .join(
            OrderItem,
            Order.order_id == OrderItem.order_id
        )
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES),
            Order.created_at.isnot(None)
        )
        .all()
    )

    if not rows:
        return pd.DataFrame()

    records = []

    for created_at, product_id, product_name, quantity in rows:
        records.append({
            "product_id": product_id,
            "product_name": product_name,
            "order_date": pd.to_datetime(created_at).date(),
            "quantity": int(quantity)
        })

    df = pd.DataFrame(records)

    daily_demand = (
        df.groupby(
            ["product_id", "product_name", "order_date"],
            as_index=False
        )["quantity"]
        .sum()
    )

    return daily_demand


def forecast_product_demand(db, product_id, forecast_days=7):
    """
    Forecast future daily product demand using Linear Regression.

    Uses a chronological holdout and compares the model against
    a simple historical-average baseline.
    """

    if forecast_days < 1 or forecast_days > 30:
        raise ValueError(
            "forecast_days must be between 1 and 30."
        )

    df = prepare_demand_data(db)

    if df.empty:
        return None

    product_data = df[
        df["product_id"] == product_id
    ].copy()

    if product_data.empty:
        return None

    product = (
        db.query(Product)
        .filter(Product.product_id == product_id)
        .first()
    )

    if not product:
        return None

    product_data = (
        product_data.groupby(
            "order_date",
            as_index=False
        )["quantity"]
        .sum()
    )

    product_data["order_date"] = pd.to_datetime(
        product_data["order_date"]
    )

    first_date = product_data["order_date"].min()
    latest_date = product_data["order_date"].max()

    all_dates = pd.date_range(
        start=first_date,
        end=latest_date,
        freq="D"
    )

    daily_series = (
        product_data.set_index("order_date")["quantity"]
        .reindex(all_dates, fill_value=0)
        .astype(float)
    )

    history_days = len(daily_series)
    sales_days = int((daily_series > 0).sum())

    if history_days < MIN_HISTORY_DAYS:
        return None

    if sales_days < MIN_SALES_DAYS:
        return None

    historical_data = pd.DataFrame({
        "day_number": range(history_days),
        "quantity": daily_series.values
    })

    X = historical_data[["day_number"]]
    y = historical_data["quantity"]

    validation_days = min(
        VALIDATION_DAYS,
        history_days // 4
    )

    train_X = X.iloc[:-validation_days]
    train_y = y.iloc[:-validation_days]

    test_X = X.iloc[-validation_days:]
    test_y = y.iloc[-validation_days:]

    # Train the validation model.
    validation_model = LinearRegression()
    validation_model.fit(train_X, train_y)

    validation_predictions = (
        validation_model.predict(test_X).clip(min=0)
    )

    model_mae = mean_absolute_error(
        test_y,
        validation_predictions
    )

    # Baseline: predict the average daily demand from training data.
    baseline_predictions = [
        max(0, float(train_y.mean()))
    ] * validation_days

    baseline_mae = mean_absolute_error(
        test_y,
        baseline_predictions
    )

    # Train final model using all available historical data.
    final_model = LinearRegression()
    final_model.fit(X, y)

    future_days = pd.DataFrame({
        "day_number": range(
            history_days,
            history_days + forecast_days
        )
    })

    predictions = (
        final_model.predict(future_days).clip(min=0)
    )

    # Identify whether the model beats the baseline.
    model_beats_baseline = model_mae < baseline_mae

    return {
        "product_id": product_id,
        "product_name": product.product_name,
        "forecast_days": forecast_days,
        "predicted_daily_demand": [
            round(float(value), 2)
            for value in predictions
        ],
        "total_predicted_demand": round(
            float(predictions.sum()), 2
        ),
        "model": "Linear Regression",
        "history_days": history_days,
        "sales_days": sales_days,
        "validation_mae": round(float(model_mae), 2),
        "baseline_mae": round(float(baseline_mae), 2),
        "model_beats_baseline": bool(model_beats_baseline),
        "validation_days": validation_days,
        "history_start": str(first_date.date()),
        "history_end": str(latest_date.date())
    }
