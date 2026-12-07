
from app.database import SessionLocal
from app.ai.fraud_detection import analyze_all_payment_risks

db = SessionLocal()

try:
    print("\n--- Smart AI Fraud Detection Test ---")

    result = analyze_all_payment_risks(db)

    print("\nTotal payments analyzed:")
    print(result["total_payments_analyzed"])

    print("\nFlagged payments:")
    print(result["flagged_payments"])

    print("\nPayment risk analysis:")

    for payment in result["results"]:
        print(payment)

finally:
    db.close()

