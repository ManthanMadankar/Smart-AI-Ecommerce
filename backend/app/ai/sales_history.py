
from sqlalchemy import func

from app.models import Order, OrderItem, Product


VALID_ORDER_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered"
]


def get_confirmed_sales_query(db):
    """
    Build a query containing only items from confirmed orders.
    """
    return (
        db.query(
            Order.order_id.label("order_id"),
            Order.created_at.label("created_at"),
            OrderItem.product_id.label("product_id"),
            OrderItem.product_name.label("product_name"),
            OrderItem.quantity.label("quantity"),
            OrderItem.subtotal.label("subtotal")
        )
        .join(
            OrderItem,
            Order.order_id == OrderItem.order_id
        )
        .filter(
            Order.order_status.in_(VALID_ORDER_STATUSES)
        )
    )


def get_sales_summary(db):
    """
    Return overall sales statistics from confirmed orders.
    """

    confirmed_sales = get_confirmed_sales_query(db).subquery()

    result = (
        db.query(
            func.count(
                func.distinct(confirmed_sales.c.order_id)
            ).label("total_orders"),

            func.coalesce(
                func.sum(confirmed_sales.c.quantity), 0
            ).label("total_units_sold"),

            func.coalesce(
                func.sum(confirmed_sales.c.subtotal), 0
            ).label("total_revenue")
        )
        .first()
    )

    return {
        "total_orders": int(result.total_orders or 0),
        "total_units_sold": int(result.total_units_sold or 0),
        "total_revenue": round(float(result.total_revenue or 0), 2)
    }


def get_product_sales_history(db):
    """
    Return product-wise sales statistics from confirmed orders only.
    Products with no confirmed sales are also included.
    """

    confirmed_sales = get_confirmed_sales_query(db).subquery()

    product_sales = (
        db.query(
            confirmed_sales.c.product_id.label("product_id"),

            func.coalesce(
                func.sum(confirmed_sales.c.quantity), 0
            ).label("total_units_sold"),

            func.coalesce(
                func.sum(confirmed_sales.c.subtotal), 0
            ).label("total_revenue"),

            func.count(
                func.distinct(func.date(confirmed_sales.c.created_at))
            ).label("sales_days"),

            func.min(
                func.date(confirmed_sales.c.created_at)
            ).label("first_sale"),

            func.max(
                func.date(confirmed_sales.c.created_at)
            ).label("last_sale")
        )
        .group_by(confirmed_sales.c.product_id)
        .subquery()
    )

    results = (
        db.query(
            Product.product_id,
            Product.product_name,

            func.coalesce(
                product_sales.c.total_units_sold, 0
            ).label("total_units_sold"),

            func.coalesce(
                product_sales.c.total_revenue, 0
            ).label("total_revenue"),

            func.coalesce(
                product_sales.c.sales_days, 0
            ).label("sales_days"),

            product_sales.c.first_sale,
            product_sales.c.last_sale
        )
        .outerjoin(
            product_sales,
            Product.product_id == product_sales.c.product_id
        )
        .order_by(Product.product_id)
        .all()
    )

    return [
        {
            "product_id": row.product_id,
            "product_name": row.product_name,
            "total_units_sold": int(row.total_units_sold or 0),
            "total_revenue": round(float(row.total_revenue or 0), 2),
            "sales_days": int(row.sales_days or 0),
            "first_sale": str(row.first_sale) if row.first_sale else None,
            "last_sale": str(row.last_sale) if row.last_sale else None
        }
        for row in results
    ]


def get_daily_sales_history(db):
    """
    Return date-wise sales statistics from confirmed orders only.
    """

    confirmed_sales = get_confirmed_sales_query(db).subquery()

    results = (
        db.query(
            func.date(
                confirmed_sales.c.created_at
            ).label("sale_date"),

            func.count(
                func.distinct(confirmed_sales.c.order_id)
            ).label("total_orders"),

            func.coalesce(
                func.sum(confirmed_sales.c.quantity), 0
            ).label("units_sold"),

            func.coalesce(
                func.sum(confirmed_sales.c.subtotal), 0
            ).label("revenue")
        )
        .filter(
            confirmed_sales.c.created_at.isnot(None)
        )
        .group_by(
            func.date(confirmed_sales.c.created_at)
        )
        .order_by(
            func.date(confirmed_sales.c.created_at)
        )
        .all()
    )

    return [
        {
            "date": str(row.sale_date),
            "total_orders": int(row.total_orders or 0),
            "units_sold": int(row.units_sold or 0),
            "revenue": round(float(row.revenue or 0), 2)
        }
        for row in results
    ]
