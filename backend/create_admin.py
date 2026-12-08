
import os
from sqlalchemy import text
from app.database import SessionLocal
from app.models import User, Role
from app.auth.security import hash_password

email = "manthan@gmail.com"
password = os.getenv("ADMIN_PASSWORD")

if not password or len(password) < 12:
    raise RuntimeError("ADMIN_PASSWORD must be at least 12 characters")

db = SessionLocal()

try:
    admin_role = db.query(Role).filter(Role.role_id == 2).first()

    if admin_role and admin_role.role_name != "admin":
        raise RuntimeError("Role ID 2 is already assigned to another role")

    if not admin_role:
        admin_role = Role(role_id=2, role_name="admin")
        db.add(admin_role)
        db.flush()

    user = db.query(User).filter(User.email == email).first()

    if not user:
        user = User(
            full_name="Manthan",
            email=email,
            password_hash=hash_password(password),
            role_id=2,
            is_active=True,
            email_verified=True
        )
        db.add(user)
    else:
        user.role_id = 2
        user.password_hash = hash_password(password)
        user.is_active = True
        user.email_verified = True

    db.execute(text("""
        SELECT setval(
            pg_get_serial_sequence('roles', 'role_id'),
            (SELECT MAX(role_id) FROM roles),
            true
        )
    """))

    db.commit()
    print("Admin account successfully created or updated.")

except Exception:
    db.rollback()
    raise
finally:
    db.close()
