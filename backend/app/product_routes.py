
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from decimal import Decimal

from app.database import get_db
from app.models import Product
from app.product_schemas import ProductResponse
from app.auth.dependencies import get_current_user

router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)


class ProductCreateRequest(BaseModel):
    product_name: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=2000)
    price: Decimal = Field(gt=0)
    stock_quantity: int = Field(ge=0)
    sku: str | None = Field(default=None, min_length=1, max_length=100)
    image_url: str | None = None


class ProductUpdateRequest(BaseModel):
    product_name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    price: Decimal | None = Field(default=None, gt=0)
    stock_quantity: int | None = Field(default=None, ge=0)
    sku: str | None = Field(default=None, min_length=1, max_length=100)
    image_url: str | None = None


def verify_admin(current_user):
    if current_user.role_id != 2:
        raise HTTPException(
            status_code=403,
            detail="Only administrators can manage products"
        )


# View active products (customers)
@router.get("/", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return (
        db.query(Product)
        .filter(Product.is_active.is_(True))
        .order_by(Product.product_id.desc())
        .all()
    )


# View ALL products (admin only)
# Keep this BEFORE /{product_id}
@router.get("/admin/all", response_model=list[ProductResponse])
def get_all_products_admin(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    verify_admin(current_user)

    return (
        db.query(Product)
        .order_by(Product.product_id.desc())
        .all()
    )


# View individual active product
@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int,
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(
        Product.product_id == product_id,
        Product.is_active.is_(True)
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return product


# Create product (admin only)
@router.post("/admin/create", response_model=ProductResponse)
def create_product(
    request: ProductCreateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    verify_admin(current_user)

    # Generate a unique SKU when the admin does not provide one
    product_sku = (
        request.sku.strip()
        if request.sku
        else f"SKU-{uuid.uuid4().hex[:12].upper()}"
    )

    if not product_sku:
        raise HTTPException(
            status_code=400,
            detail="SKU cannot be empty"
        )

    # Check whether the SKU already exists
    existing_sku = db.query(Product).filter(
        Product.sku == product_sku
    ).first()

    if existing_sku:
        raise HTTPException(
            status_code=400,
            detail="This SKU already exists"
        )

    product = Product(
        product_name=request.product_name.strip(),
        description=request.description,
        price=request.price,
        stock_quantity=request.stock_quantity,
        sku=product_sku,
        image_url=request.image_url,
        is_active=True
    )

    db.add(product)
    db.commit()
    db.refresh(product)

    return product


# Update product (admin only)
@router.patch("/admin/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    request: ProductUpdateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    verify_admin(current_user)

    product = db.query(Product).filter(
        Product.product_id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    update_data = request.model_dump(exclude_unset=True)

    for field, value in update_data.items():

        if field == "product_name" and value is not None:
            value = value.strip()

            if not value:
                raise HTTPException(
                    status_code=400,
                    detail="Product name cannot be empty"
                )

        if field == "sku":
            if value is None:
                continue

            value = value.strip()

            if not value:
                raise HTTPException(
                    status_code=400,
                    detail="SKU cannot be empty"
                )

            existing_sku = db.query(Product).filter(
                Product.sku == value,
                Product.product_id != product_id
            ).first()

            if existing_sku:
                raise HTTPException(
                    status_code=400,
                    detail="This SKU already exists"
                )

        setattr(product, field, value)

    db.commit()
    db.refresh(product)

    return product


# Activate or deactivate product (admin only)
@router.patch("/admin/{product_id}/active")
def update_product_active_status(
    product_id: int,
    is_active: bool,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    verify_admin(current_user)

    product = db.query(Product).filter(
        Product.product_id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    product.is_active = is_active

    db.commit()

    return {
        "message": "Product status updated successfully",
        "product_id": product.product_id,
        "is_active": product.is_active
    }
