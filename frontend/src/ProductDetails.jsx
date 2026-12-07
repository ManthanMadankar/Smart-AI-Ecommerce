import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

import {
  getProduct,
  addToCart,
  API_BASE_URL,
} from "./api";

function BackButton({ onBack, label = "Back to Products" }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      className="back-button"
      onClick={onBack}
      initial={reduceMotion ? false : { opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={reduceMotion ? undefined : { x: -4, scale: 1.02 }}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.2 }}
    >
      <span className="back-arrow">←</span>
      <span>{label}</span>
    </motion.button>
  );
}

function ProductDetails({
  productId,
  onBack,
  token,
  onProductSelect,
}) {
  const reduceMotion = useReducedMotion();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [addingToCart, setAddingToCart] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [cartError, setCartError] = useState("");

  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");

  const contentVariants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: reduceMotion
        ? { duration: 0 }
        : { duration: 0.45, staggerChildren: 0.08 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 14 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0 : 0.35, ease: "easeOut" },
    },
  };

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      try {
        setLoading(true);
        setError("");
        setProduct(null);

        const data = await getProduct(productId);
        if (active) setProduct(data);
      } catch (err) {
        if (active) setError(err.message || "Unable to load product.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProduct();

    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecommendations() {
      try {
        setRecommendationsLoading(true);
        setRecommendationError("");
        setRecommendations([]);

        const response = await fetch(
          `${API_BASE_URL}/api/recommendations/${productId}?limit=4`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Recommendations are currently unavailable.");
        }

        const data = await response.json();
        if (!controller.signal.aborted) {
          setRecommendations(data.recommendations || []);
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setRecommendationError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setRecommendationsLoading(false);
        }
      }
    }

    if (productId) loadRecommendations();

    return () => controller.abort();
  }, [productId]);

  async function handleAddToCart() {
    if (!product || addingToCart) return;

    try {
      setAddingToCart(true);
      setCartMessage("");
      setCartError("");

      await addToCart(token, product.product_id, 1);
      setCartMessage("Product added to cart successfully!");
    } catch (err) {
      setCartError(err.message || "Unable to add this product to your cart.");
    } finally {
      setAddingToCart(false);
    }
  }

  function getImageUrl(image) {
    if (!image) return null;

    return image.startsWith("/uploads/")
      ? `${API_BASE_URL}${image}`
      : image;
  }

  if (loading) {
    return (
      <div className="product-details-loading-wrap">
        <motion.div
          className="loading-container"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <motion.div
            className="loading-spinner"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{
              duration: 1,
              repeat: Infinity,
              ease: "linear",
            }}
          />
          <motion.p
            animate={reduceMotion ? undefined : { opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            Loading product details...
          </motion.p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <motion.div
        className="product-details product-details-state"
        initial={reduceMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <BackButton onBack={onBack} />
        <div className="product-state-card">
          <span className="product-state-icon">⚠</span>
          <p>{error}</p>
        </div>
      </motion.div>
    );
  }

  if (!product) {
    return (
      <motion.div
        className="product-details product-details-state"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <BackButton onBack={onBack} />
        <div className="product-state-card">
          <span className="product-state-icon"></span>
          <p>Product not found.</p>
        </div>
      </motion.div>
    );
  }

  const imageUrl = getImageUrl(product.image_url);
  const inStock = product.stock_quantity > 0;

  return (
    <motion.div
      className="product-details"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.4 }}
    >
      <div className="product-details-top-bar">
        <BackButton onBack={onBack} />
        {product.category && (
          <span className="product-breadcrumb-badge">{product.category}</span>
        )}
      </div>

      <div className="product-details-content">
        <motion.div
          className="product-details-image-container"
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.5,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {imageUrl ? (
            <motion.img
              src={imageUrl}
              alt={product.product_name}
              className="product-details-image"
              animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
              whileHover={reduceMotion ? undefined : { scale: 1.03 }}
              transition={{
                y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
                scale: { duration: 0.3 },
              }}
            />
          ) : (
            <div className="product-details-image-empty">
              <span>No image available</span>
            </div>
          )}
        </motion.div>

        <motion.div
          className="product-details-info"
          variants={contentVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div className="product-badges-row" variants={itemVariants}>
            <span
              className={`product-stock-pill ${
                inStock ? "in-stock" : "out-of-stock"
              }`}
            >
              <span className="stock-dot" />
              {inStock
                ? `${product.stock_quantity} available in stock`
                : "Out of Stock"}
            </span>

            {product.sku && (
              <span className="product-sku-pill">SKU: {product.sku}</span>
            )}
          </motion.div>

          <motion.h1 variants={itemVariants}>
            {product.product_name}
          </motion.h1>

          <motion.div className="product-price-section" variants={itemVariants}>
            <h2>
              ₹
              {Number(product.price).toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h2>
            <span className="product-tax-note">Taxes included</span>
          </motion.div>

          {product.description && (
            <motion.div
              className="product-description-wrap"
              variants={itemVariants}
            >
              <h4 className="product-section-title">Description</h4>
              <p>{product.description}</p>
            </motion.div>
          )}

          <motion.div className="product-cta-wrap" variants={itemVariants}>
            <motion.button
              className="add-to-cart-button"
              onClick={handleAddToCart}
              disabled={!inStock || addingToCart || !token}
              whileHover={
                !reduceMotion && !addingToCart && inStock && token
                  ? { scale: 1.02, y: -2 }
                  : undefined
              }
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              transition={{ duration: 0.18 }}
            >
              {addingToCart ? (
                <>
                  <span className="button-spinner" />
                  Adding to Cart...
                </>
              ) : (
                <>
                  <span>Add to Cart</span>
                  <span>—</span>
                  <span>
                    ₹
                    {Number(product.price).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </>
              )}
            </motion.button>

            {!token && (
              <p className="product-login-notice">
                <span></span> Please log in to add this item to your cart.
              </p>
            )}
          </motion.div>

          <AnimatePresence mode="wait">
            {cartMessage && (
              <motion.div
                key="cart-success"
                className="cart-success-message"
                initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                role="status"
              >
                <span>✓</span>
                <span>{cartMessage}</span>
              </motion.div>
            )}

            {cartError && (
              <motion.div
                key="cart-error"
                className="cart-error-message"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                role="alert"
              >
                <span>⚠</span>
                <span>{cartError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div className="product-perks-row" variants={itemVariants}>
            <div className="product-perk-item">
              <span className="perk-icon"></span>
              <span>100% Authentic Quality</span>
            </div>
            <div className="product-perk-item">
              <span className="perk-icon"></span>
              
            </div>
            <div className="product-perk-item">
            
              
            </div>
          </motion.div>
        </motion.div>
      </div>

      <motion.section
        className="ai-recommendations"
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: reduceMotion ? 0 : 0.45 }}
      >
        <div className="ai-recommendations-heading-wrap">
          <div className="ai-rec-tag">Smart AI Recommendations</div>
          <h2>You May Also Like</h2>
          <p>
            Curated recommendations calculated by our similarity engine.
          </p>
        </div>

        {recommendationsLoading && (
          <div className="ai-rec-state">
            <span className="loading-spinner small" />
            <p>Finding similar products...</p>
          </div>
        )}

        {recommendationError && (
          <div className="ai-rec-state error">
            <p>{recommendationError}</p>
          </div>
        )}

        {!recommendationsLoading &&
          !recommendationError &&
          recommendations.length === 0 && (
            <div className="ai-rec-state empty">
              <p>No similar products available right now.</p>
            </div>
          )}

        <motion.div className="ai-recommendations-grid" layout>
          <AnimatePresence mode="popLayout">
            {recommendations.map((item, index) => (
              <motion.div
                className="ai-recommendation-card"
                key={item.product_id}
                layout
                initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.35,
                  delay: reduceMotion ? 0 : index * 0.08,
                }}
                whileHover={reduceMotion ? undefined : { y: -6 }}
              >
                <div className="ai-rec-img-wrap">
                  <motion.img
                    src={
                      getImageUrl(item.image_url) ||
                      "https://placehold.co/300x200?text=Product"
                    }
                    alt={item.product_name}
                    whileHover={reduceMotion ? undefined : { scale: 1.05 }}
                    transition={{ duration: 0.3 }}
                  />
                  {typeof item.similarity_score === "number" && (
                    <span className="ai-similarity-badge">
                      {(item.similarity_score * 100).toFixed(0)}% Match
                    </span>
                  )}
                </div>

                <div className="ai-rec-body">
                  <h3>{item.product_name}</h3>

                  <p className="ai-rec-price">
                    ₹
                    {Number(item.price).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>

                  <motion.button
                    type="button"
                    className="ai-rec-view-btn"
                    disabled={!onProductSelect}
                    onClick={() => onProductSelect?.(item.product_id)}
                    whileHover={reduceMotion ? undefined : { y: -2, scale: 1.01 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                  >
                    View Product →
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </motion.section>
    </motion.div>
  );
}

export default ProductDetails;
