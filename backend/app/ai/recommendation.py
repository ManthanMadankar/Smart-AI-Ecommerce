
from sqlalchemy.orm import Session
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.models import Product


def get_product_recommendations(
    db: Session,
    product_id: int,
    limit: int = 4
):
    """
    Recommend products similar to a selected product
    using TF-IDF and cosine similarity.
    """

    products = (
        db.query(Product)
        .filter(Product.is_active == True)
        .all()
    )

    if len(products) < 2:
        return []

    product_ids = [product.product_id for product in products]

    if product_id not in product_ids:
        return []

    # Combine product information into text
    product_texts = []

    for product in products:
        text = " ".join([
            product.product_name or "",
            product.description or "",
            product.category or ""
        ])

        product_texts.append(text)

    # Convert product text into numerical features
    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2)
    )

    try:
        tfidf_matrix = vectorizer.fit_transform(product_texts)
    except ValueError:
        return []

    # Calculate product similarities
    similarity_matrix = cosine_similarity(tfidf_matrix)

    selected_index = product_ids.index(product_id)

    similarities = list(
        enumerate(similarity_matrix[selected_index])
    )

    # Sort by highest similarity
    similarities.sort(
        key=lambda item: item[1],
        reverse=True
    )

    recommendations = []

    for index, score in similarities:
        if index == selected_index:
            continue

        product = products[index]

        recommendations.append({
            "product_id": product.product_id,
            "product_name": product.product_name,
            "description": product.description,
            "price": float(product.price),
            "category": product.category,
            "image_url": product.image_url,
            "stock_quantity": product.stock_quantity,
            "similarity_score": round(float(score), 4)
        })

        if len(recommendations) >= limit:
            break

    return recommendations
