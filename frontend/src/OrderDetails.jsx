import React, { useEffect, useState } from "react";
import { getOrderDetails } from "./api";

const ORDER_STAGES = [
  { key: "pending", label: "Order Placed" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

function getStageIndex(status) {
  const s = (status || "").toLowerCase().trim();
  if (s === "pending" || s === "placed" || s === "created") return 0;
  if (s === "processing" || s === "confirmed" || s === "packed") return 1;
  if (s === "shipped" || s === "in_transit" || s === "out_for_delivery")
    return 2;
  if (s === "delivered" || s === "completed") return 3;
  return 0;
}

function OrderDetails({ token, orderId, onBack }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrder = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getOrderDetails(token, orderId);
      setOrder(data);
    } catch (err) {
      setError(err?.message || "Failed to load order details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [token, orderId]);

  const formatPrice = (val) => {
    const num = Number(val);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  if (loading) {
    return (
      <div className="order-details-shell">
        <div className="order-details-nav">
          <button
            type="button"
            className="order-details-back-btn"
            onClick={onBack}
          >
            ← Back to My Orders
          </button>
        </div>
        <div className="order-details-state-card">
          <div className="order-details-spinner" />
          <p>Loading your order details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="order-details-shell">
        <div className="order-details-nav">
          <button
            type="button"
            className="order-details-back-btn"
            onClick={onBack}
          >
            ← Back to My Orders
          </button>
        </div>
        <div className="order-details-state-card order-details-error-card">
          <div className="order-details-state-icon">⚠️</div>
          <h3>Unable to Load Order</h3>
          <p>{error}</p>
          <div className="order-details-error-actions">
            <button
              type="button"
              className="order-details-primary-btn"
              onClick={loadOrder}
            >
              Try Again
            </button>
            <button
              type="button"
              className="order-details-secondary-btn"
              onClick={onBack}
            >
              Return to Orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="order-details-shell">
        <div className="order-details-nav">
          <button
            type="button"
            className="order-details-back-btn"
            onClick={onBack}
          >
            ← Back to My Orders
          </button>
        </div>
        <div className="order-details-state-card">
          <h3>Order Not Found</h3>
          <p>We could not locate the details for this order.</p>
          <button
            type="button"
            className="order-details-secondary-btn"
            onClick={onBack}
          >
            Return to Orders
          </button>
        </div>
      </div>
    );
  }

  const rawStatus = (order.order_status || "pending").toLowerCase();
  const isCancelled = rawStatus === "cancelled" || rawStatus === "canceled";
  const currentIndex = getStageIndex(rawStatus);

  return (
    <div className="order-details-shell">
      {/* Top Navigation */}
      <div className="order-details-nav">
        <button
          type="button"
          className="order-details-back-btn"
          onClick={onBack}
        >
          <span className="order-back-arrow">←</span> Back to My Orders
        </button>
      </div>

      {/* Hero Banner with Summary & Price */}
      <div className="order-details-banner">
        <div className="order-details-banner-info">
          <div className="order-details-badge-row">
            <span className="order-details-kicker">Order Overview</span>
            <span
              className={`order-details-badge status-${
                isCancelled ? "cancelled" : rawStatus
              }`}
            >
              {order.order_status || "Pending"}
            </span>
          </div>
          <h1 className="order-details-title">Order #{order.order_number}</h1>
          <p className="order-details-ref">
            <strong>Internal Reference:</strong> {order.order_id}
          </p>
        </div>

        <div className="order-details-banner-total">
          <small>Total Amount</small>
          <strong>₹{formatPrice(order.total_amount)}</strong>
        </div>
      </div>

      {/* Visual Progress Tracker */}
      <div className="order-details-progress-card">
        {isCancelled ? (
          <div className="order-progress-cancelled-box">
            <span className="order-progress-cancelled-icon">✕</span>
            <div>
              <strong>This order has been cancelled</strong>
              <p>
                If payment was deducted, your refund will be returned to your
                original payment method.
              </p>
            </div>
          </div>
        ) : (
          <div className="order-tracker-wrap">
            <div className="order-tracker-line-bg" />
            <div
              className="order-tracker-line-fill"
              style={{
                width: `${(currentIndex / (ORDER_STAGES.length - 1)) * 100}%`,
              }}
            />

            <div className="order-tracker-steps">
              {ORDER_STAGES.map((stage, idx) => {
                const isCompleted = idx < currentIndex;
                const isCurrent = idx === currentIndex;
                const isUpcoming = idx > currentIndex;

                return (
                  <div
                    key={stage.key}
                    className={`order-tracker-step ${
                      isCompleted ? "completed" : ""
                    } ${isCurrent ? "active" : ""} ${
                      isUpcoming ? "upcoming" : ""
                    }`}
                  >
                    <div className="order-tracker-dot">
                      {isCompleted ? "✓" : idx + 1}
                    </div>
                    <span className="order-tracker-label">{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Two-Column Layout */}
      <div className="order-details-grid">
        {/* Left Column: Product List */}
        <div className="order-details-main">
          <div className="order-details-panel">
            <div className="order-panel-header">
              <h2>Items Ordered</h2>
              <span className="order-items-counter">
                {order.items?.length || 0}{" "}
                {order.items?.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="order-items-list">
              {order.items?.map((item) => (
                <div key={item.product_id} className="order-detail-item">
                  <div className="order-item-thumbnail">
                    {item.image_url || item.image ? (
                      <img
                        src={
                          (item.image_url || item.image)?.startsWith(
                            "/uploads/",
                          )
                            ? `${import.meta.env.VITE_API_URL}${item.image_url || item.image}`
                            : item.image_url || item.image
                        }
                        alt={item.product_name}
                      />
                    ) : (
                      <div className="order-item-thumb-placeholder">
                        <span></span>
                      </div>
                    )}
                  </div>

                  <div className="order-item-info">
                    <h3 className="order-item-title">{item.product_name}</h3>
                    <div className="order-item-meta-tags">
                      <span className="order-item-qty-tag">
                        Qty: {item.quantity}
                      </span>
                      <span className="order-item-unit-tag">
                        ₹{formatPrice(item.unit_price)} each
                      </span>
                    </div>
                  </div>

                  <div className="order-item-pricing">
                    <small>Subtotal</small>
                    <strong>₹{formatPrice(item.subtotal)}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Address & Payment Summary */}
        <div className="order-details-sidebar">
          {/* Shipping Address */}
          <div className="order-details-panel">
            <div className="order-panel-header">
              <h2>Delivery Address</h2>
            </div>
            <div className="order-shipping-container">
              <div className="order-shipping-pin">📍</div>
              <div className="order-shipping-content">
                <strong>Recipient Address</strong>
                <p>
                  {order.shipping_address || "No shipping address provided."}
                </p>
              </div>
            </div>
          </div>

          {/* Payment Breakdown */}
          <div className="order-details-panel">
            <div className="order-panel-header">
              <h2>Payment Breakdown</h2>
            </div>
            <div className="order-cost-breakdown">
              <div className="order-cost-row">
                <span>Items Subtotal</span>
                <span>₹{formatPrice(order.total_amount)}</span>
              </div>
              <div className="order-cost-row">
                <span>Standard Delivery</span>
                <span className="order-cost-free">FREE</span>
              </div>
              <div className="order-cost-row">
                <span>Estimated Taxes & Fees</span>
                <span>Included</span>
              </div>
              <div className="order-cost-divider" />
              <div className="order-cost-row order-cost-grand-total">
                <span>Total Paid</span>
                <strong>₹{formatPrice(order.total_amount)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderDetails;
