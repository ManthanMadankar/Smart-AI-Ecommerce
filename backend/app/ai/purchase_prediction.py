
import pandas as pd

from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    roc_auc_score,
    accuracy_score,
)

from app.models import User, Order


VALID_ORDER_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered",
]

PREDICTION_DAYS = 30
FEATURE_WINDOW_DAYS = 90
MIN_CUSTOMERS = 1
MIN_TRAINING_ROWS = 1


FEATURES = [
    "order_count",
    "total_spent",
    "days_since_last_order",
]


def prepare_customer_data(db):
    """
    Create historical customer snapshots.

    Each snapshot uses only orders available before its cutoff.
    The target indicates whether the customer purchases during
    the following 30 days.
    """

    users = (
        db.query(User)
        .filter(User.is_active.is_(True))
        .all()
    )

    if not users:
        return pd.DataFrame()

    orders = (
        db.query(Order)
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES),
            Order.created_at.isnot(None),
        )
        .order_by(Order.created_at.asc())
        .all()
    )

    if not orders:
        return pd.DataFrame()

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

    first_date = order_df["created_at"].min()
    latest_date = order_df["created_at"].max()

    # Need a 90-day feature window and a 30-day label window.
    first_cutoff = first_date + pd.Timedelta(
        days=FEATURE_WINDOW_DAYS
    )

    last_cutoff = latest_date - pd.Timedelta(
        days=PREDICTION_DAYS
    )

    if first_cutoff > last_cutoff:
        return pd.DataFrame()

    user_ids = [user.user_id for user in users]
    records = []

    cutoffs = pd.date_range(
        start=first_cutoff,
        end=last_cutoff,
        freq="D",
    )

    for cutoff in cutoffs:
        feature_start = cutoff - pd.Timedelta(
            days=FEATURE_WINDOW_DAYS
        )

        future_end = cutoff + pd.Timedelta(
            days=PREDICTION_DAYS
        )

        historical = order_df[
            (order_df["created_at"] > feature_start)
            & (order_df["created_at"] <= cutoff)
        ]

        future = order_df[
            (order_df["created_at"] > cutoff)
            & (order_df["created_at"] <= future_end)
        ]

        grouped = historical.groupby("user_id")

        for user_id in user_ids:
            customer_orders = grouped.get_group(user_id) if user_id in grouped.groups else None

            if customer_orders is None:
                order_count = 0
                total_spent = 0.0
                days_since_last_order = FEATURE_WINDOW_DAYS
            else:
                order_count = len(customer_orders)
                total_spent = float(
                    customer_orders["total_amount"].sum()
                )

                last_order = customer_orders["created_at"].max()

                days_since_last_order = min(
                    (cutoff - last_order).days,
                    FEATURE_WINDOW_DAYS,
                )

            future_purchase = (
                future["user_id"] == user_id
            ).any()

            records.append({
                "user_id": user_id,
                "cutoff_date": cutoff,
                "order_count": order_count,
                "total_spent": total_spent,
                "days_since_last_order": days_since_last_order,
                "will_purchase": int(future_purchase),
            })

    return pd.DataFrame(records)


def train_purchase_model(df):
    """
    Train and time-validate a Logistic Regression model.

    Returns None when there is insufficient data or validation
    cannot be performed reliably.
    """

    if df.empty:
        return None

    required_columns = FEATURES + [
        "user_id",
        "cutoff_date",
        "will_purchase",
    ]

    if not all(column in df.columns for column in required_columns):
        return None

    df = df.dropna(
        subset=FEATURES + ["will_purchase", "cutoff_date"]
    ).copy()

    unique_customers = df["user_id"].nunique()

    if unique_customers < MIN_CUSTOMERS:
        return None

    if len(df) < MIN_TRAINING_ROWS:
        return None

    if df["will_purchase"].nunique() < 2:
        return None

    # Keep later snapshots out of training for a time-based test.
    unique_dates = sorted(df["cutoff_date"].unique())

    if len(unique_dates) < 3:
        return None

    split_index = max(1, int(len(unique_dates) * 0.8))

    if split_index >= len(unique_dates):
        return None

    split_date = unique_dates[split_index]

    train_df = df[df["cutoff_date"] < split_date]
    test_df = df[df["cutoff_date"] >= split_date]

    if (
        train_df.empty
        or test_df.empty
        or train_df["will_purchase"].nunique() < 2
        or test_df["will_purchase"].nunique() < 2
    ):
        return None

    # Avoid training on repeated snapshots from too few customers.
    if train_df["user_id"].nunique() < MIN_CUSTOMERS:
        return None

    model = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        (
            "classifier",
            LogisticRegression(
                class_weight="balanced",
                max_iter=1000,
                random_state=42,
            ),
        ),
    ])

    model.fit(
        train_df[FEATURES],
        train_df["will_purchase"],
    )

    test_probabilities = model.predict_proba(
        test_df[FEATURES]
    )[:, 1]

    test_predictions = (
        test_probabilities >= 0.5
    ).astype(int)

    # Keep validation information with the trained model.
    model.validation_metrics = {
        "accuracy": float(
            accuracy_score(
                test_df["will_purchase"],
                test_predictions,
            )
        ),
        "roc_auc": float(
            roc_auc_score(
                test_df["will_purchase"],
                test_probabilities,
            )
        ),
        "training_rows": int(len(train_df)),
        "testing_rows": int(len(test_df)),
        "training_customers": int(
            train_df["user_id"].nunique()
        ),
    }

    # Refit on all available historical snapshots after validation.
    model.fit(df[FEATURES], df["will_purchase"])

    return model

