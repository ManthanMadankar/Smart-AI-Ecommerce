
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getMyCart,
  updateCartItem,
  removeCartItem
} from "./api";

function Cart({ token, onBack, onCheckout }) {
  const [cart, setCart] = useState({
    items: [],
    total_items: 0,
    total_amount: "0.00"
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingItem, setUpdatingItem] = useState(null);

  async function loadCart(showLoader = true) {
    try {
      if (showLoader) setLoading(true);
      setError("");

      const data = await getMyCart(token);
      setCart(data);
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoader) setLoading(false);
    }
  }

  useEffect(() => {
    loadCart();
  }, [token]);

  async function handleQuantityChange(item, newQuantity) {
    if (newQuantity < 1) return;

    try {
      setUpdatingItem(item.cart_item_id);
      setError("");

      await updateCartItem(
        token,
        item.cart_item_id,
        newQuantity
      );

      await loadCart(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingItem(null);
    }
  }

  async function handleRemove(itemId) {
    try {
      setUpdatingItem(itemId);
      setError("");

      await removeCartItem(token, itemId);
      await loadCart(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingItem(null);
    }
  }

  const formatPrice = (price) =>
    Number(price || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  if (loading) {
    return (
      <motion.div
        className="cart-loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <motion.div
          className="cart-loading-spinner"
          animate={{ rotate: 360 }}
          transition={{
            duration: 1,
            repeat: Infinity,
            ease: "linear"
          }}
        />
        <p>Preparing your shopping cart...</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="cart-page"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* Page Header */}
      <div className="cart-header">
        <div>
          <span className="cart-eyebrow">
            SMART AI SHOPPING
          </span>
          <h1>My Shopping Cart</h1>
          <p>Review your products before checkout.</p>
        </div>

        <motion.div
          className="cart-count-badge"
          whileHover={{ scale: 1.06 }}
        >
          
          <strong>{cart.total_items}</strong>
          <small>Items</small>
        </motion.div>
      </div>

      {/* Back Button */}
      <motion.button
        type="button"
        className="shopping-back-button"
        onClick={onBack}
        whileHover={{ x: -5 }}
        whileTap={{ scale: 0.96 }}
      >
        <span>←</span> Continue Shopping
      </motion.button>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="cart-error-box"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <span>⚠️</span> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty Cart */}
      {cart.items.length === 0 ? (
        <motion.div
          className="empty-cart-card"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="empty-cart-icon"></div>
          <h2>Your cart is waiting!</h2>
          <p>
            You haven't added any products yet.
            Discover something you'll love.
          </p>

          <motion.button
            className="cart-primary-button"
            onClick={onBack}
            whileHover={{ y: -3, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
          >
            Explore Products <span>→</span>
          </motion.button>
        </motion.div>
      ) : (
        <div className="cart-layout">

          {/* Cart Products */}
          <div className="cart-products-section">
            <div className="cart-section-heading">
              <h2>Your Products</h2>
              <span>{cart.total_items} items</span>
            </div>

            <div className="cart-products-list">
              <AnimatePresence>
                {cart.items.map((item) => (
                  <motion.div
                    className="cart-item-card"
                    key={item.cart_item_id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -30 }}
                    transition={{ duration: 0.3 }}
                  >
                    {/* Product Image */}
                    <div className="cart-product-image-box">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="cart-product-image"
                        />
                      ) : (
                        <span className="cart-image-placeholder">
                          
                        </span>
                      )}
                    </div>

                    {/* Product Information */}
                    <div className="cart-product-info">
                      <h3>{item.product_name}</h3>

                      <p className="cart-unit-price">
                        ₹{formatPrice(item.price)} each
                      </p>

                      <div className="cart-quantity-control">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={
                            updatingItem === item.cart_item_id ||
                            item.quantity <= 1
                          }
                          onClick={() =>
                            handleQuantityChange(
                              item,
                              item.quantity - 1
                            )
                          }
                        >
                          −
                        </button>

                        <span>
                          {updatingItem === item.cart_item_id
                            ? "..."
                            : item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={
                            updatingItem === item.cart_item_id
                          }
                          onClick={() =>
                            handleQuantityChange(
                              item,
                              item.quantity + 1
                            )
                          }
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="cart-remove-button"
                        disabled={
                          updatingItem === item.cart_item_id
                        }
                        onClick={() =>
                          handleRemove(item.cart_item_id)
                        }
                      >
                       Remove
                      </button>
                    </div>

                    {/* Subtotal */}
                    <div className="cart-item-subtotal">
                      <small>Subtotal</small>
                      <strong>
                        ₹{formatPrice(item.subtotal)}
                      </strong>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Cart Summary */}
          <motion.aside
            className="cart-summary-card"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
          >
            <div className="cart-summary-heading">
              <h2>Order Summary</h2>
            </div>

            <div className="cart-summary-row">
              <span>Total Items</span>
              <strong>{cart.total_items}</strong>
            </div>

            <div className="cart-summary-row">
              <span>Product Subtotal</span>
              <strong>
                ₹{formatPrice(cart.total_amount)}
              </strong>
            </div>

            <div className="cart-summary-divider" />

            <div className="cart-total-row">
              <span>Total Amount</span>
              <strong>
                ₹{formatPrice(cart.total_amount)}
              </strong>
            </div>

            <p className="cart-summary-note">
              Final charges and delivery details will be
              shown during checkout.
            </p>

            <motion.button
              type="button"
              className="cart-checkout-button"
              onClick={() => onCheckout(cart)}
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
            >
              Proceed to Checkout
              <span>→</span>
            </motion.button>

            <div className="cart-secure-note">
              Secure checkout with Smart AI
            </div>
          </motion.aside>
        </div>
      )}
    </motion.div>
  );
}

export default Cart;
