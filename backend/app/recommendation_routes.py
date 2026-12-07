
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.ai.recommendation import get_product_recommendations

router = APIRouter(
    prefix="/api/recommendations",
    tags=["AI Recommendations"]
)


@router.get("/{product_id}")
def recommend_products(
    product_id: int,
    limit: int = Query(default=4, ge=1, le=20),
    db: Session = Depends(get_db)
):
    recommendations = get_product_recommendations(
        db=db,
        product_id=product_id,
        limit=limit
    )

    if not recommendations:
        raise HTTPException(
            status_code=404,
            detail="No recommendations found for this product."
        )

    return {
        "success": True,
        "product_id": product_id,
        "recommendations": recommendations
    }
