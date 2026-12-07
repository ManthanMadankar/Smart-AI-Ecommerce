from sqlalchemy import (
    Column,
    BigInteger,
    Integer,
    String,
    Boolean,
    ForeignKey,
    TIMESTAMP,
    func,
    Identity,
    Numeric,
    Text,
    Date
)

from app.database import Base


class Role(Base):
    __tablename__ = "roles"

    role_id = Column(Integer, primary_key=True, index=True)
    role_name = Column(String(50), unique=True, nullable=False)


class User(Base):
    __tablename__ = "users"

    user_id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    role_id = Column(
        Integer,
        ForeignKey("roles.role_id"),
        nullable=False
    )

    full_name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    phone = Column(String(20))

    is_active = Column(Boolean, default=True)
    email_verified = Column(Boolean, default=False)

    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

class Product(Base):
    __tablename__ = "products"

    product_id = Column(
        BigInteger,
        Identity(always=True),
        primary_key=True
    )

    product_name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    price = Column(Numeric(12, 2), nullable=False)
    stock_quantity = Column(Integer, default=0, nullable=False)
    sku = Column(String(100), unique=True, nullable=False)
    category = Column(String(100), nullable=True)
    image_url = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=True)

    # The existing database enforces the category foreign key.
    category_id = Column(BigInteger, nullable=True)

    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

class Cart(Base):
    __tablename__ = "cart"

    cart_id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    user_id = Column(
        BigInteger,
        ForeignKey("users.user_id"),
        nullable=False
    )

    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


class CartItem(Base):
    __tablename__ = "cart_items"

    cart_item_id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    cart_id = Column(
        BigInteger,
        ForeignKey("cart.cart_id"),
        nullable=False
    )

    product_id = Column(
        BigInteger,
        ForeignKey("products.product_id"),
        nullable=False
    )

    quantity = Column(Integer, nullable=False)

    added_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

class Order(Base):
    __tablename__ = "orders"

    order_id = Column(
        BigInteger,
        Identity(always=True),
        primary_key=True
    )
    user_id = Column(
        BigInteger,
        ForeignKey("users.user_id"),
        nullable=False
    )
    order_number = Column(String(100), nullable=False)
    total_amount = Column(Numeric(12, 2), nullable=False)
    order_status = Column(
        String(50),
        nullable=False,
        default="pending",
        server_default="pending"
    )
    shipping_address = Column(Text, nullable=False)

    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

    # Shipment tracking details
    tracking_number = Column(
        String(100),
        nullable=True
    )

    delivery_partner = Column(
        String(100),
        nullable=True
    )

    estimated_delivery_date = Column(
        Date,
        nullable=True
    )

    shipped_at = Column(
        TIMESTAMP(timezone=True),
        nullable=True
    )

    delivered_at = Column(
        TIMESTAMP(timezone=True),
        nullable=True
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    order_item_id = Column(
        BigInteger,
        Identity(always=True),
        primary_key=True
    )
    order_id = Column(
        BigInteger,
        ForeignKey("orders.order_id"),
        nullable=False
    )
    product_id = Column(
        BigInteger,
        ForeignKey("products.product_id"),
        nullable=False
    )
    product_name = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(12, 2), nullable=False)
    subtotal = Column(Numeric(12, 2), nullable=False)

class Payment(Base):
    __tablename__ = "payments"

    payment_id = Column(
        BigInteger,
        Identity(always=True),
        primary_key=True
    )

    order_id = Column(
        BigInteger,
        ForeignKey("orders.order_id"),
        nullable=False
    )

    payment_provider = Column(
        String(50),
        nullable=False,
        server_default="razorpay"
    )

    gateway_order_id = Column(String(255), nullable=True)

    gateway_payment_id = Column(String(255), nullable=True)

    amount = Column(Numeric(12, 2), nullable=False)

    currency = Column(
        String(10),
        nullable=False,
        server_default="INR"
    )

    payment_status = Column(
        String(50),
        nullable=False,
        server_default="created"
    )

    signature_verified = Column(
        Boolean,
        nullable=True,
        server_default="false"
    )

    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )
