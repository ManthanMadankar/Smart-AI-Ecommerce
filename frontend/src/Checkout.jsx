
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  checkoutOrder,
  createPaymentOrder,
  verifyPayment,
} from "./api";

function Checkout({ token, cart, onBack, onOrderPlaced }) {
  const DELIVERY_FEE = 60;

  const itemsTotal = Number(cart?.total_amount || 0);
  const totalPayable = itemsTotal + DELIVERY_FEE;

  const [shippingAddress, setShippingAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  const formatPrice = (price) =>
    Number(price || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const handleCheckout = async (event) => {
    event.preventDefault();
    setError("");

    if (shippingAddress.trim().length < 10) {
      setError(
        "Please enter a complete shipping address (at least 10 characters)."
      );
      return;
    }

    if (!window.Razorpay) {
      setError(
        "Razorpay Checkout could not be loaded. Please refresh the page."
      );
      return;
    }

    try {
      setLoading(true);

      // Step 1: Create pending order in Smart AI.
      const createdOrder = await checkoutOrder(
        token,
        shippingAddress.trim()
      );

      // Step 2: Create Razorpay payment order.
      const paymentOrder = await createPaymentOrder(
        token,
        createdOrder.order_id
      );

      // Step 3: Open Razorpay Checkout.
      const options = {
        key: paymentOrder.key_id,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: "Smart AI Store",
        description: `Order #${createdOrder.order_number}`,
        order_id: paymentOrder.razorpay_order_id,

        handler: async function (response) {
          try {
            setLoading(true);

            // Step 4: Verify payment on backend.
            const verification = await verifyPayment(token, response);

            if (verification.payment_status !== "captured") {
              throw new Error(
                "Payment verification was unsuccessful. Please contact support."
              );
            }

            setOrder(createdOrder);

            if (onOrderPlaced) {
              onOrderPlaced(createdOrder);
            }
          } catch (err) {
            setError(
              err.message ||
                "Payment verification failed. Contact support before retrying."
            );
          } finally {
            setLoading(false);
          }
        },

        modal: {
          ondismiss: function () {
            setLoading(false);
            setError(
              "Payment window was closed. Your order remains pending."
            );
          },
        },

        theme: {
          color: "#2d6a4f",
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", function (response) {
        setLoading(false);
        setError(
          response.error?.description ||
            "Payment failed. Please try again."
        );
      });

      razorpay.open();
    } catch (err) {
      setError(err.message || "Unable to start checkout.");
      setLoading(false);
    }
  };

  // Payment Success Screen.
  if (order) {
    return (
      <motion.div
        className="checkout-page"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <div className="checkout-success-card">
          <div className="checkout-success-badge">
            <span>✓</span>
          </div>

          <span className="checkout-eyebrow">ORDER CONFIRMED</span>
          <h2>Payment Successful!</h2>

          <p className="checkout-success-subtext">
            Thank you for your purchase. We have received your payment
            and your order is now being processed.
          </p>

          <div className="checkout-order-details-box">
            <div className="checkout-detail-row">
              <span>Order Number</span>
              <strong className="checkout-order-num">
                #{order.order_number}
              </strong>
            </div>

            <div className="checkout-detail-row">
              <span>Total Paid</span>
              <strong className="checkout-order-amt">
                ₹{formatPrice(order.total_amount)}
              </strong>
            </div>

            <div className="checkout-detail-row">
              <span>Payment Status</span>
              <span className="checkout-status-pill status-paid">
                Paid
              </span>
            </div>
          </div>

          <motion.button
            type="button"
            className="checkout-primary-btn"
            onClick={onBack}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            Continue Shopping <span>→</span>
          </motion.button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="checkout-page"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="checkout-header">
        <div>
          <span className="checkout-eyebrow">SECURE CHECKOUT</span>
          <h1>Complete Your Order</h1>
          <p>
            Please enter your delivery details to proceed to payment.
          </p>
        </div>
      </div>

      {/* Back Button */}
      <div className="checkout-action-bar">
        <motion.button
          type="button"
          className="shopping-back-button"
          onClick={onBack}
          whileHover={{ x: -4 }}
          whileTap={{ scale: 0.97 }}
        >
          <span>←</span> Back to Cart
        </motion.button>
      </div>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="checkout-error-box"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <span>⚠️</span> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2-Column Layout */}
      <div className="checkout-layout">
        {/* Left Column: Shipping Form */}
        <div className="checkout-form-section">
          <form
            className="checkout-form-card"
            onSubmit={handleCheckout}
          >
            <div className="checkout-card-header">
              <span className="checkout-step-num">1</span>
              <div>
                <h3>Delivery Address</h3>
                <p>Where should we deliver your order?</p>
              </div>
            </div>

            <div className="checkout-input-group">
              <label htmlFor="shippingAddress">
                Full Street Address, Landmark & PIN Code *
              </label>

              <textarea
                id="shippingAddress"
                value={shippingAddress}
                onChange={(e) =>
                  setShippingAddress(e.target.value)
                }
                placeholder="House / Flat No., Apartment Name, Street, Landmark, City, State, PIN Code"
                rows="4"
                required
                minLength={10}
                maxLength={1000}
                disabled={loading}
              />

              <small className="checkout-helper-text">
                {shippingAddress.length}/1000 characters (minimum 10)
              </small>
            </div>

            <motion.button
              type="submit"
              className="checkout-pay-button"
              disabled={
                loading || shippingAddress.trim().length < 10
              }
              whileHover={!loading ? { y: -2, scale: 1.01 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
            >
              {loading ? (
                <>
                  <span className="checkout-spinner" />
                  Processing Payment...
                </>
              ) : (
                <>
                  Pay ₹{formatPrice(totalPayable)} with Razorpay
                  <span>→</span>
                </>
              )}
            </motion.button>
          </form>
        </div>

        {/* Right Column: Order Summary */}
        <motion.aside
          className="checkout-summary-card"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="checkout-summary-header">
            <span className="checkout-summary-eyebrow">
              ORDER REVIEW
            </span>
            <h3>Items in Cart ({cart?.total_items || 0})</h3>
          </div>

          <div className="checkout-items-list">
            {cart?.items?.map((item) => (
              <div
                key={item.cart_item_id}
                className="checkout-item-row"
              >
                <div className="checkout-item-info">
                  <strong>{item.product_name}</strong>
                  <span className="checkout-item-qty">
                    Qty: {item.quantity}
                  </span>
                </div>

                <span className="checkout-item-price">
                  ₹{formatPrice(item.subtotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="checkout-summary-divider" />

          <div className="checkout-price-breakdown">
            <div className="checkout-breakdown-row">
              <span>Items Total</span>
              <strong>₹{formatPrice(itemsTotal)}</strong>
            </div>

            <div className="checkout-breakdown-row">
              <span>Standard Delivery</span>
              <strong>₹{formatPrice(DELIVERY_FEE)}</strong>
            </div>
          </div>

          <div className="checkout-summary-divider" />

          <div className="checkout-total-row">
            <div>
              <span>Total Payable</span>
              <small>All taxes included</small>
            </div>

            <strong>₹{formatPrice(totalPayable)}</strong>
          </div>
        </motion.aside>
      </div>
    </motion.div>
  );
}

export default Checkout;
