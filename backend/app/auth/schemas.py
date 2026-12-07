
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(
        min_length=12,
        max_length=128
    )

    phone: str | None = Field(
        default=None,
        max_length=20
    )


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: EmailStr
    role_id: int
    is_active: bool

    class Config:
        from_attributes = True

from pydantic import BaseModel, EmailStr, Field


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
