
from app.database import SessionLocal
from app.ai.demand_forecasting import (
    prepare_demand_data,
    forecast_product_demand,
)

db = SessionLocal()

try:
    print("\n--- Smart AI Demand Forecasting Test ---")

    demand_data = prepare_demand_data(db)

    if demand_data.empty:
        print("No eligible sales data found.")
    else:
        print("\nDaily product demand:")
        print(demand_data.to_string(index=False))

        print("\n--- Product Forecasts ---")

        product_ids = demand_data["product_id"].unique()

        for product_id in product_ids:
            result = forecast_product_demand(
                db,
                int(product_id),
                forecast_days=7
            )

            if result:
                print("\nForecast:", result)
            else:
                print(
                    f"\nProduct {product_id}: "
                    "Not enough historical sales data for forecasting."
                )

finally:
    db.close()
