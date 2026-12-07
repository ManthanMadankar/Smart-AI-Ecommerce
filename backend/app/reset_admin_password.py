
from getpass import getpass

from app.database import SessionLocal
from app.models import User
from app.auth.security import hash_password, verify_password


db = SessionLocal()

try:
    email = "manthan@gmail.com"

    user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if not user:
        print("Manthan account not found.")
        raise SystemExit(1)

    if user.role_id != 2:
        print("Account is not assigned the admin role.")
        raise SystemExit(1)

    password = getpass("Enter new admin password: ")
    confirm_password = getpass("Confirm new admin password: ")

    if len(password) < 12:
        print("Password must contain at least 12 characters.")
        raise SystemExit(1)

    if password != confirm_password:
        print("Passwords do not match.")
        raise SystemExit(1)

    user.password_hash = hash_password(password)

    db.commit()

    if verify_password(password, user.password_hash):
        print("Admin password reset successfully!")
        print("Manthan's admin role remains unchanged.")
    else:
        print("Password verification failed.")

except Exception:
    db.rollback()
    raise

finally:
    db.close()
