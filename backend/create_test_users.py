
from app.database import SessionLocal
from app.models import User, Role
from pwdlib import PasswordHash

password_hash = PasswordHash.recommended()

test_users = [
    ("Test Customer 01", "customer01@smartai.test", "SmartAI@User01"),
    ("Test Customer 02", "customer02@smartai.test", "SmartAI@User02"),
    ("Test Customer 03", "customer03@smartai.test", "SmartAI@User03"),
    ("Test Customer 04", "customer04@smartai.test", "SmartAI@User04"),
    ("Test Customer 05", "customer05@smartai.test", "SmartAI@User05"),
    ("Test Customer 06", "customer06@smartai.test", "SmartAI@User06"),
    ("Test Customer 07", "customer07@smartai.test", "SmartAI@User07"),
    ("Test Customer 08", "customer08@smartai.test", "SmartAI@User08"),
    ("Test Customer 09", "customer09@smartai.test", "SmartAI@User09"),
    ("Test Customer 10", "customer10@smartai.test", "SmartAI@User10"),
]

db = SessionLocal()

try:
    customer_role = db.query(Role).filter(
        Role.role_id == 1
    ).first()

    if not customer_role:
        raise Exception("Customer role (role_id=1) not found.")

    created_count = 0
    skipped_count = 0

    for full_name, email, password in test_users:

        existing_user = db.query(User).filter(
            User.email == email
        ).first()

        if existing_user:
            print(f"Already exists: {email}")
            skipped_count += 1
            continue

        new_user = User(
            role_id=1,
            full_name=full_name,
            email=email,
            password_hash=password_hash.hash(password),
            is_active=True,
            email_verified=False
        )

        db.add(new_user)
        created_count += 1

    db.commit()

    print("\n========== RESULT ==========")
    print(f"Accounts created: {created_count}")
    print(f"Accounts skipped: {skipped_count}")
    print("============================")

    print("\nTest account login details:")
    for full_name, email, password in test_users:
        print(f"{full_name}: {email} | {password}")

except Exception as error:
    db.rollback()
    print("Error creating accounts:", error)

finally:
    db.close()
