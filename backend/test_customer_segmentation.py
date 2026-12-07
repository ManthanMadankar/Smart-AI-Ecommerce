
from app.database import SessionLocal
from app.ai.customer_segmentation import (
    prepare_customer_rfm,
    segment_customers,
)

db = SessionLocal()

try:
    print("\n--- Smart AI Customer Segmentation Test ---")

    rfm_data = prepare_customer_rfm(db)

    if rfm_data.empty:
        print("No customers with valid purchase history found.")
    else:
        print("\nCustomer RFM Data:")
        print(rfm_data.to_string(index=False))

        print("\n--- Customer Segments ---")

        result = segment_customers(db)

        print(result)

finally:
    db.close()
