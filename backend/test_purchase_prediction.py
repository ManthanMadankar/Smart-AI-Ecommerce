
from app.database import SessionLocal
from app.ai.purchase_prediction import (
    prepare_customer_data,
    train_purchase_model,
)

db = SessionLocal()

try:
    print("\n--- Customer Purchase Prediction Test ---")

    customer_data = prepare_customer_data(db)
    print("\nTotal customers loaded:", len(customer_data))
    if customer_data.empty:
        print("Not enough customer order history to prepare training data.")
    else:
        print("\nCustomer data:")
        print(customer_data.to_string(index=False))

        model = train_purchase_model(customer_data)

        if model is None:
            print("\nNot enough data to train a reliable prototype model.")
        else:
            print("\nPrototype model trained successfully!")

finally:
    db.close()
