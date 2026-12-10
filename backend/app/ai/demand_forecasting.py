
import pandas as pd

from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

from app.models import Order, OrderItem, Product


VALID_ORDER_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered"
]

MIN_SALES_DAYS = 2
VALIDATION_DAYS = 7


def prepare_demand_data(db):
    """Collect genuine daily product sales."""

    rows = (
        db.query(
            Order.created_at,
            OrderItem.product_id,
            OrderItem.product_name,
            OrderItem.quantity
        )
        .join(OrderItem, Order.order_id == OrderItem.order_id)
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES),
            Order.created_at.isnot(None)
        )
        .all()
    )

    if not rows:
        return pd.DataFrame()

    df = pd.DataFrame([
        {
            "product_id": row.product_id,
            "product_name": row.product_name,
            "order_date": pd.to_datetime(row.created_at).date(),
            "quantity": int(row.quantity)
        }
        for row in rows
    ])

    return (
        df.groupby(
            ["product_id", "product_name", "order_date"],
            as_index=False
        )["quantity"].sum()
    )


def build_forecast(
    product,
    forecast_days,
    daily_series,
    source
):
    """Build a seven-day forecast and identify its data source."""

    history_days = len(daily_series)
    sales_days = int((daily_series > 0).sum())

    if history_days == 0:
        return None

    # Fallback: use a transparent average-demand estimate.
    if sales_days < MIN_SALES_DAYS or history_days < 2:

        average_demand = (
            float(daily_series.mean())
            if history_days else 0.0
        )

        # No sales yet: return a neutral zero estimate,
        # not invented sales.
        predictions = [max(0, average_demand)] * forecast_days

        return {
            "product_id": product.product_id,
            "product_name": product.product_name,
            "forecast_days": forecast_days,
            "predicted_daily_demand": [
                round(value, 2) for value in predictions
            ],
            "total_predicted_demand": round(sum(predictions), 2),
            "model": "Historical Average Fallback",
            "forecast_source": "limited_sales_history",
            "history_days": history_days,
            "sales_days": sales_days,
            "validation_mae": None,
            "baseline_mae": None,
            "model_beats_baseline": None
        }

    X = pd.DataFrame({
        "day_number": range(history_days)
    })
    y = daily_series.values

    validation_days = min(
        VALIDATION_DAYS,
        max(1, history_days // 4)
    )

    train_X = X.iloc[:-validation_days]
    train_y = y[:-validation_days]

    test_X = X.iloc[-validation_days:]
    test_y = y[-validation_days:]

    # If the training set is too small, use average fallback.
    if len(train_X) < 2:
        predictions = [float(daily_series.mean())] * forecast_days

        return {
            "product_id": product.product_id,
            "product_name": product.product_name,
            "forecast_days": forecast_days,
            "predicted_daily_demand": [
                round(max(0, value), 2) for value in predictions
            ],
            "total_predicted_demand": round(sum(predictions), 2),
            "model": "Historical Average Fallback",
            "forecast_source": "limited_sales_history",
            "history_days": history_days,
            "sales_days": sales_days,
            "validation_mae": None,
            "baseline_mae": None,
            "model_beats_baseline": None
        }

    validation_model = LinearRegression()
    validation_model.fit(train_X, train_y)

    model_predictions = validation_model.predict(test_X).clip(min=0)

    model_mae = mean_absolute_error(
        test_y,
        model_predictions
    )

    baseline_predictions = [max(0, float(train_y.mean()))] * validation_days

    baseline_mae = mean_absolute_error(
        test_y,
        baseline_predictions
    )

    # Train final model on all history.
    final_model = LinearRegression()
    final_model.fit(X, y)

    future_days = pd.DataFrame({
        "day_number": range(
            history_days,
            history_days + forecast_days
        )
    })

    predictions = final_model.predict(future_days).clip(min=0)

    # Use the baseline when regression performs worse.
    model_beats_baseline = model_mae < baseline_mae

    if not model_beats_baseline:
        predictions = [
            max(0, float(daily_series.mean()))
        ] * forecast_days

    return {
        "product_id": product.product_id,
        "product_name": product.product_name,
        "forecast_days": forecast_days,
        "predicted_daily_demand": [
            round(float(value), 2) for value in predictions
        ],
        "total_predicted_demand": round(
            float(sum(predictions)), 2
        ),
        "model": (
            "Linear Regression"
            if model_beats_baseline
            else "Historical Average Baseline"
        ),
        "forecast_source": "real_sales_history",
        "history_days": history_days,
        "sales_days": sales_days,
        "validation_mae": round(float(model_mae), 2),
        "baseline_mae": round(float(baseline_mae), 2),
        "model_beats_baseline": bool(model_beats_baseline),
        "validation_days": validation_days
    }


def forecast_product_demand(db, product_id, forecast_days=7):
    """Forecast one product using available real sales history."""

    if forecast_days < 1 or forecast_days > 30:
        raise ValueError("forecast_days must be between 1 and 30.")

    product = (
        db.query(Product)
        .filter(Product.product_id == product_id)
        .first()
    )

    if not product:
        return None

    df = prepare_demand_data(db)

    product_data = (
        df[df["product_id"] == product_id].copy()
        if not df.empty
        else pd.DataFrame()
    )

    if product_data.empty:
        # No sales history: report unavailable rather than
        # inventing demand.
        return {
            "product_id": product.product_id,
            "product_name": product.product_name,
            "forecast_days": forecast_days,
            "predicted_daily_demand": [0] * forecast_days,
            "total_predicted_demand": 0,
            "model": "No Sales History",
            "forecast_source": "no_sales_history",
            "history_days": 0,
            "sales_days": 0,
            "message": "No confirmed sales history. Demand cannot be estimated reliably."
        }

    product_data = (
        product_data.groupby("order_date", as_index=False)["quantity"]
        .sum()
    )

    product_data["order_date"] = pd.to_datetime(
        product_data["order_date"]
    )

    dates = pd.date_range(
        start=product_data["order_date"].min(),
        end=product_data["order_date"].max(),
        freq="D"
    )

    daily_series = (
        product_data.set_index("order_date")["quantity"]
        .reindex(dates, fill_value=0)
        .astype(float)
    )

    return build_forecast(
        product,
        forecast_days,
        daily_series,
        "real_sales_history"
    )


def forecast_all_products(db, forecast_days=7):
    """Generate forecasts for every product."""

    if forecast_days < 1 or forecast_days > 30:
        raise ValueError("forecast_days must be between 1 and 30.")

    products = db.query(Product).all()

    results = []

    for product in products:
        result = forecast_product_demand(
            db,
            product.product_id,
            forecast_days
        )

        if result:
            results.append(result)

    available = sum(
        1 for item in results
        if item["forecast_source"] == "real_sales_history"
    )

    return {
        "success": True,
        "products_analysed": len(products),
        "forecasts_available": available,
        "products": results
    }
