from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.schemas import (
    UserRegister,
    UserLogin,
    TokenResponse
)
from app.auth.security import (
    hash_password,
    verify_password,
    create_access_token
)
from app.database import get_db
from app.models import User, Role
from app.auth.dependencies import get_current_user

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(
    user_data: UserRegister,
    db: Session = Depends(get_db)
):
    existing_user = (
        db.query(User)
        .filter(User.email == user_data.email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email is already registered"
        )

    customer_role = (
        db.query(Role)
        .filter(Role.role_name == "customer")
        .first()
    )

    if customer_role is None:
        raise HTTPException(
            status_code=500,
            detail="Customer role is not configured"
        )

    new_user = User(
        full_name=user_data.full_name,
        email=user_data.email.strip().lower(),
        password_hash=hash_password(user_data.password),
        phone=user_data.phone,
        role_id=customer_role.role_id
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "Registration successful",
        "user_id": new_user.user_id,
        "email": new_user.email
    }


@router.post("/login", response_model=TokenResponse)
def login_user(
    user_data: UserLogin,
    db: Session = Depends(get_db)
):
    email = user_data.email.strip().lower()

    user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if not user or not verify_password(
        user_data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="This account is inactive"
        )

    access_token = create_access_token(
        user.user_id
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


@router.get("/me")
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return {
        "user_id": current_user.user_id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone": current_user.phone,
        "role_id": current_user.role_id,
        "is_active": current_user.is_active
    }