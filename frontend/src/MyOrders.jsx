
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getMyOrders } from "./api";

const orderStages = [
  "pending",
  "processing",
  "shipped",
  "delivered"
];

function OrderProgress({ status }) {
  const currentStatus = (status || "pending").toLowerCase();

  if (currentStatus === "cancelled") {
    return (
      <div className="order-cancelled">
        <span>✕</span>
        This order has been cancelled.
      </div>
    );
  }

  const currentIndex = orderStages.indexOf(currentStatus);

  const progressIndex =
    currentStatus === "paid" ||
    currentStatus === "confirmed"
      ? 0
      : currentIndex;

  return (
    <div className="order-progress-section">
      <h4>Order Progress</h4>

      <div className="order-progress-track">
        {orderStages.map((stage, index) => {
          const completed =
            progressIndex >= index && progressIndex !== -1;

          return (
            <div
              className="order-progress-step"
              key={stage}
            >
              <div
                className={`order-progress-circle ${
                  completed ? "completed" : ""
                }`}
              >
                {completed ? "✓" : index + 1}
              </div>

              <small className={completed ? "stage-active" : ""}>
                {stage}
              </small>
            </div>
          );
        })}
      </div>

      <p className="order-current-status">
        Current Status:
        <strong>{currentStatus.toUpperCase()}</strong>
      </p>
    </div>
  );
}

function MyOrders({ token, onBack, onViewOrder }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOrders() {
      try {
        setLoading(true);
        setError("");

        const data = await getMyOrders(token);
        setOrders(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadOrders();
  }, [token]);

  function formatDate(date) {
    if (!date) return "Not available";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  function formatPrice(price) {
    return Number(price || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function getStatusClass(status) {
    const value = (status || "pending").toLowerCase();

    if (value === "delivered") return "status-delivered";
    if (value === "shipped") return "status-shipped";
    if (value === "processing") return "status-processing";
    if (value === "paid" || value === "confirmed") {
      return "status-paid";
    }
    if (value === "cancelled") return "status-cancelled";

    return "status-pending";
  }

  if (loading) {
    return (
      <motion.div
        className="orders-loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <motion.div
          className="orders-loading-spinner"
          animate={{ rotate: 360 }}
          transition={{
            duration: 1,
            repeat: Infinity,
            ease: "linear"
          }}
        />
        <p>Loading your orders...</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="orders-page"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* Header */}
      <div className="orders-header">
        <div>
          <span className="orders-eyebrow">
            YOUR SMART AI ACCOUNT
          </span>
          <h1>My Orders</h1>
          <p>
            Track your purchases and stay updated on deliveries.
          </p>
        </div>

        <motion.div
          className="orders-count-card"
          whileHover={{ scale: 1.05 }}
        >
          <span></span>
          <strong>{orders.length}</strong>
          <small>Total Orders</small>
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
        <span>←</span> Back to Shopping
      </motion.button>

      {/* Error */}
      {error && (
        <div className="orders-error-box">
          <span>⚠️</span> {error}
        </div>
      )}

      {/* Empty Orders */}
      {!error && orders.length === 0 && (
        <motion.div
          className="empty-orders-card"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="empty-orders-icon"></div>
          <h2>No orders yet!</h2>
          <p>
            Your shopping journey starts here.
            Explore our products and place your first order.
          </p>

          <motion.button
            className="orders-primary-button"
            onClick={onBack}
            whileHover={{ y: -3, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
          >
            Start Shopping <span>→</span>
          </motion.button>
        </motion.div>
      )}

      {/* Order Cards */}
      {!error && orders.length > 0 && (
        <div className="orders-list">
          <AnimatePresence>
            {orders.map((order, index) => (
              <motion.div
                className="order-card"
                key={order.order_id}
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.4,
                  delay: index * 0.08
                }}
                whileHover={{
                  y: -4,
                  boxShadow: "0 15px 35px rgba(40, 35, 90, 0.10)"
                }}
              >
                {/* Order Header */}
                <div className="order-card-header">
                  <div>
                    <span className="order-label">
                      ORDER NUMBER
                    </span>
                    <h3>#{order.order_number}</h3>
                  </div>

                  <span
                    className={`order-status-badge ${getStatusClass(
                      order.order_status
                    )}`}
                  >
                    {(order.order_status || "pending").replace(
                      "_",
                      " "
                    )}
                  </span>
                </div>

                {/* Order Information */}
                <div className="order-info-grid">
                  <div>
                    <span>Order Total</span>
                    <strong>
                      ₹{formatPrice(order.total_amount)}
                    </strong>
                  </div>

                  <div>
                    <span>Order Status</span>
                    <strong className="order-info-status">
                      {(order.order_status || "pending").toUpperCase()}
                    </strong>
                  </div>
                </div>

                {/* Shipping Address */}
                <div className="order-address-box">
                  <span className="order-info-icon">📍</span>
                  <div>
                    <strong>Shipping Address</strong>
                    <p>
                      {order.shipping_address || "Not available"}
                    </p>
                  </div>
                </div>

                {/* Progress */}
                <OrderProgress status={order.order_status} />

                {/* Shipment Tracking */}
                <div className="shipment-section">
                  <div className="shipment-heading">
                    <span></span>
                    <h4>Shipment Tracking</h4>
                  </div>

                  {order.tracking_number ? (
                    <div className="shipment-details-grid">
                      <div>
                        <span>Tracking Number</span>
                        <strong>{order.tracking_number}</strong>
                      </div>

                      <div>
                        <span>Delivery Partner</span>
                        <strong>
                          {order.delivery_partner || "Not available"}
                        </strong>
                      </div>

                      <div>
                        <span>Estimated Delivery</span>
                        <strong>
                          {formatDate(order.estimated_delivery_date)}
                        </strong>
                      </div>

                      <div>
                        <span>Shipped On</span>
                        <strong>{formatDate(order.shipped_at)}</strong>
                      </div>

                      <div>
                        <span>Delivered On</span>
                        <strong>{formatDate(order.delivered_at)}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="shipment-pending-message">
                      Tracking details will appear here once your
                      order is shipped.
                    </p>
                  )}
                </div>

                {/* Purchased Products */}
                <div className="purchased-products-section">
                  <h4>Purchased Products</h4>

                  {(order.items || []).map((item, itemIndex) => (
                    <div
                      className="purchased-product-row"
                      key={`${item.product_id}-${itemIndex}`}
                    >
                      <div>
                        <strong>{item.product_name}</strong>
                        <span>Quantity: {item.quantity}</span>
                      </div>

                      <strong>
                        ₹{formatPrice(item.subtotal)}
                      </strong>
                    </div>
                  ))}
                </div>

                {/* View Order Button */}
                <motion.button
                  type="button"
                  className="view-order-button"
                  onClick={() => onViewOrder(order.order_id)}
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  View Order Details
                  <span>→</span>
                </motion.button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

export default MyOrders;
