
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Cart, CartItem, Product
from app.cart_schemas import AddToCartRequest
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/cart", tags=["Shopping Cart"])


@router.post("/items")
def add_to_cart(
    request: AddToCartRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Find the requested active product
    product = db.query(Product).filter(
        Product.product_id == request.product_id,
        Product.is_active.is_(True)
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    if request.quantity > product.stock_quantity:
        raise HTTPException(
            status_code=400,
            detail="Requested quantity exceeds available stock"
        )

    # Find this customer's cart
    cart = db.query(Cart).filter(
        Cart.user_id == current_user.user_id
    ).first()

    # Create a cart if one does not exist
    if cart is None:
        cart = Cart(user_id=current_user.user_id)
        db.add(cart)
        db.flush()

    # Check whether the product is already in the cart
    cart_item = db.query(CartItem).filter(
        CartItem.cart_id == cart.cart_id,
        CartItem.product_id == product.product_id
    ).first()

    if cart_item:
        new_quantity = cart_item.quantity + request.quantity

        if new_quantity > product.stock_quantity:
            raise HTTPException(
                status_code=400,
                detail="Total quantity exceeds available stock"
            )

        cart_item.quantity = new_quantity

    else:
        cart_item = CartItem(
            cart_id=cart.cart_id,
            product_id=product.product_id,
            quantity=request.quantity
        )
        db.add(cart_item)

    db.commit()
    db.refresh(cart_item)

    return {
        "message": "Product added to cart successfully",
        "cart_item_id": cart_item.cart_item_id,
        "product_id": product.product_id,
        "product_name": product.product_name,
        "quantity": cart_item.quantity
    }

from decimal import Decimal

from app.cart_schemas import CartResponse, CartItemResponse


@router.get("/", response_model=CartResponse)
def get_my_cart(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Find only the logged-in user's cart
    cart = db.query(Cart).filter(
        Cart.user_id == current_user.user_id
    ).first()

    # Return an empty cart if one does not exist
    if cart is None:
        return CartResponse(
            items=[],
            total_items=0,
            total_amount=Decimal("0.00")
        )

    # Get cart items with their product information
    results = (
        db.query(CartItem, Product)
        .join(
            Product,
            CartItem.product_id == Product.product_id
        )
        .filter(CartItem.cart_id == cart.cart_id)
        .all()
    )

    items = []
    total_items = 0
    total_amount = Decimal("0.00")

    for cart_item, product in results:
        subtotal = product.price * cart_item.quantity

        items.append(
            CartItemResponse(
                cart_item_id=cart_item.cart_item_id,
                product_id=product.product_id,
                product_name=product.product_name,
                price=product.price,
                quantity=cart_item.quantity,
                subtotal=subtotal,
                image_url=product.image_url
            )
        )

        total_items += cart_item.quantity
        total_amount += subtotal

    return CartResponse(
        items=items,
        total_items=total_items,
        total_amount=total_amount
    )

from app.cart_schemas import UpdateCartItemRequest


@router.put("/items/{cart_item_id}")
def update_cart_item(
    cart_item_id: int,
    request: UpdateCartItemRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Find the customer's cart
    cart = db.query(Cart).filter(
        Cart.user_id == current_user.user_id
    ).first()

    if cart is None:
        raise HTTPException(
            status_code=404,
            detail="Cart not found"
        )

    # Find an item belonging to this customer's cart
    cart_item = db.query(CartItem).filter(
        CartItem.cart_item_id == cart_item_id,
        CartItem.cart_id == cart.cart_id
    ).first()

    if cart_item is None:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found"
        )

    # Check product availability
    product = db.query(Product).filter(
        Product.product_id == cart_item.product_id,
        Product.is_active.is_(True)
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    if request.quantity > product.stock_quantity:
        raise HTTPException(
            status_code=400,
            detail="Requested quantity exceeds available stock"
        )

    cart_item.quantity = request.quantity

    db.commit()
    db.refresh(cart_item)

    return {
        "message": "Cart quantity updated successfully",
        "cart_item_id": cart_item.cart_item_id,
        "quantity": cart_item.quantity
    }

@router.delete("/items/{cart_item_id}")
def remove_cart_item(
    cart_item_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Find the logged-in customer's cart
    cart = db.query(Cart).filter(
        Cart.user_id == current_user.user_id
    ).first()

    if cart is None:
        raise HTTPException(
            status_code=404,
            detail="Cart not found"
        )

    # Verify that the item belongs to this customer's cart
    cart_item = db.query(CartItem).filter(
        CartItem.cart_item_id == cart_item_id,
        CartItem.cart_id == cart.cart_id
    ).first()

    if cart_item is None:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found"
        )

    db.delete(cart_item)
    db.commit()

    return {
        "message": "Product removed from cart successfully",
        "cart_item_id": cart_item_id
    }
