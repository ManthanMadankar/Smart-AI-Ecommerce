
from datetime import datetime, timezone

import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

from app.models import User, Order


VALID_ORDER_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered",
]

MIN_CUSTOMERS = 5


def prepare_customer_rfm(db):
    """
    Prepare customer RFM data from genuine completed
    or successfully progressing orders.
    """

    users = (
        db.query(User)
        .filter(User.is_active == True)
        .all()
    )

    orders = (
        db.query(Order)
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES)
        )
        .all()
    )

    valid_orders = [
        order for order in orders
        if order.created_at is not None
    ]

    if not valid_orders:
        return pd.DataFrame()

    reference_date = datetime.now(timezone.utc)

    records = []

    orders_by_user = {}

    for order in valid_orders:
        orders_by_user.setdefault(
            order.user_id, []
        ).append(order)

    for user in users:
        customer_orders = orders_by_user.get(
            user.user_id, []
        )

        if not customer_orders:
            continue

        latest_order = max(
            order.created_at
            for order in customer_orders
        )

        # Handle timezone-aware and naive timestamps.
        if latest_order.tzinfo is None:
            latest_order = latest_order.replace(
                tzinfo=timezone.utc
            )

        recency = max(
            0,
            (reference_date - latest_order).days
        )

        frequency = len(customer_orders)

        monetary = sum(
            float(order.total_amount or 0)
            for order in customer_orders
        )

        records.append({
            "user_id": user.user_id,
            "customer_name": user.full_name,
            "recency": recency,
            "frequency": frequency,
            "monetary": monetary,
        })

    return pd.DataFrame(records)


def segment_customers(db):
    """
    Segment customers using RFM and K-Means.
    """

    df = prepare_customer_rfm(db)

    if len(df) < MIN_CUSTOMERS:
        return {
            "success": False,
            "prediction_available": False,
            "message": (
                f"At least {MIN_CUSTOMERS} customers with "
                "valid purchase history are required "
                "for experimental segmentation."
            ),
            "total_customers": len(df),
            "segments": {},
            "customers": [],
        }

    features = [
        "recency",
        "frequency",
        "monetary",
    ]

    # Log transformation reduces the effect of
    # extremely large spending values.
    X = df[features].copy()
    X["monetary"] = X["monetary"].clip(lower=0)

    X["monetary"] = X["monetary"].apply(
        lambda value: __import__("math").log1p(value)
    )

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # Use no more than 3 clusters and never more
    # clusters than distinct customer profiles.
    distinct_profiles = len(X.drop_duplicates())

    n_clusters = min(3, distinct_profiles)

    if n_clusters < 2:
        return {
            "success": False,
            "prediction_available": False,
            "message": "Not enough distinct customer profiles.",
            "total_customers": len(df),
            "segments": {},
            "customers": [],
        }

    model = KMeans(
        n_clusters=n_clusters,
        random_state=42,
        n_init=10,
    )

    df["cluster"] = model.fit_predict(X_scaled)

    # Name clusters based on their actual RFM averages.
    summary = df.groupby("cluster")[features].mean()

    # Rank using relative customer engagement:
    # lower recency and higher frequency/spending.
    summary["engagement"] = (
        -summary["recency"].rank(pct=True)
        + summary["frequency"].rank(pct=True)
        + summary["monetary"].rank(pct=True)
    )

    ordered_clusters = (
        summary["engagement"]
        .sort_values(ascending=False)
        .index.tolist()
    )

    labels = {}

    if len(ordered_clusters) == 3:
        labels = {
            ordered_clusters[0]: "High Value",
            ordered_clusters[1]: "Regular",
            ordered_clusters[2]: "Occasional",
        }
    else:
        labels = {
            ordered_clusters[0]: "High Value",
            ordered_clusters[1]: "Occasional",
        }

    df["segment_name"] = df["cluster"].map(labels)

    segment_counts = {
        str(name): int(count)
        for name, count in
        df["segment_name"].value_counts().items()
    }

    return {
        "success": True,
        "prediction_available": True,
        "message": "Experimental RFM segmentation completed.",
        "total_customers": len(df),
        "segments": segment_counts,
        "customers": df[
            [
                "user_id",
                "customer_name",
                "recency",
                "frequency",
                "monetary",
                "segment_name",
            ]
        ].to_dict(orient="records"),
    }
