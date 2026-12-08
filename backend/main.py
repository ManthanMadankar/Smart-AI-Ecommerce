import os
from pathlib import Path
from app.sales_history_routes import router as sales_history_router
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.recommendation_routes import router as recommendation_router
from sqlalchemy import text
from app.purchase_prediction_routes import router as purchase_prediction_router
from app.database import engine
from app.database import Base
from app import models
from app.product_routes import router as product_router
from app.cart_routes import router as cart_router
from app.auth.routes import router as auth_router
from app.order_routes import router as order_router
from app.payment_routes import router as payment_router
from app.image_routes import router as image_router
from app.demand_forecasting_routes import router as demand_forecasting_router
from app.customer_segmentation_routes import router as customer_segmentation_router
from app.fraud_detection_routes import router as fraud_detection_router

app = FastAPI(
    title="SmartCart AI API",
    description="AI-powered e-commerce application",
    version="1.0.0"
)
Base.metadata.create_all(bind=engine)
with engine.begin() as connection:
    connection.execute(
        text("""
            INSERT INTO roles (role_name)
            VALUES ('customer')
            ON CONFLICT (role_name) DO NOTHING
        """)
    )
if os.getenv("BOOTSTRAP_ADMIN") == "true":
    import runpy
    runpy.run_path(
        str(Path(__file__).resolve().parent / "create_admin.py")
    )
UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads"
)

app.include_router(auth_router)
app.include_router(product_router)
app.include_router(cart_router)
app.include_router(order_router)
app.include_router(payment_router)
app.include_router(image_router)
app.include_router(recommendation_router)
app.include_router(purchase_prediction_router)
app.include_router(demand_forecasting_router)
app.include_router(customer_segmentation_router)
app.include_router(fraud_detection_router)
app.include_router(sales_history_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://smart-ai-ecommerce.onrender.com",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



@app.get("/")
def home():
    return {
        "message": "Welcome to SmartCart AI!",
        "status": "Backend is running successfully"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "SmartCart AI"
    }


@app.get("/api/message")
def get_message():
    return {
        "message": "Hello from SmartCart AI Backend!",
        "success": True
    }


@app.get("/api/db-check")
def database_check():
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("SELECT current_database()")
            )
            database_name = result.scalar()

        return {
            "success": True,
            "database": database_name,
            "message": "PostgreSQL connected successfully!"
        }

    except Exception:
        return {
            "success": False,
            "message": "Database connection failed. Check backend logs."
        }