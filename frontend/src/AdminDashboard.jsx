import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const API = `${import.meta.env.VITE_API_URL || "https://smart-ai-backend-lddr.onrender.com"}/api`;
const SERVER = import.meta.env.VITE_API_URL || "https://smart-ai-backend-lddr.onrender.com";

function getSafeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  try {
    const url = new URL(value, SERVER);

    if (!["http:", "https:"].includes(url.protocol)) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function AdminDashboard({ token, onBack }) {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [orderId, setOrderId] = useState("");
  const [status, setStatus] = useState("processing");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [deliveryPartner, setDeliveryPartner] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [salesHistory, setSalesHistory] = useState(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesError, setSalesError] = useState("");

  const emptyProduct = {
    product_name: "",
    description: "",
    price: "",
    stock_quantity: "",
    image_url: "",
  };

  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingProductId, setEditingProductId] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");

  const [aiInsights, setAiInsights] = useState({
    fraud: null,
    purchase: null,
    segmentation: null,
    demand: [],
    recommendations: null,
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [fraudFilter, setFraudFilter] = useState("all");
  const [paymentRiskData, setPaymentRiskData] = useState(null);
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskError, setRiskError] = useState("");

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || "Request failed");
    }
    return data;
  }

  async function loadOrders() {
    const data = await apiRequest(`${API}/orders/admin/all`);
    setOrders(data);
  }

  async function loadProducts() {
    const data = await apiRequest(`${API}/products/admin/all`);
    setProducts(data);
    return data;
  }

  async function loadSalesHistory() {
    setSalesLoading(true);
    setSalesError("");
    try {
      const data = await apiRequest(`${API}/sales-history/admin`);
      setSalesHistory(data);
    } catch (err) {
      setSalesError(err.message || "Unable to load sales history.");
    } finally {
      setSalesLoading(false);
    }
  }

  async function loadPaymentRiskRecords() {
    setRiskLoading(true);
    setRiskError("");
    try {
      const data = await apiRequest(`${API}/ai/fraud-detection/admin`);
      setPaymentRiskData(data);
    } catch (err) {
      setRiskError(err.message || "Unable to load payment risk records.");
    } finally {
      setRiskLoading(false);
    }
  }

  async function loadAIInsights(productList = products) {
    setAiLoading(true);
    setAiError("");

    try {
      const [purchaseResult, segmentationResult] = await Promise.allSettled([
        apiRequest(`${API}/ai/purchase-prediction/admin`),
        apiRequest(`${API}/ai/customer-segmentation/admin`),
      ]);

      const purchase =
        purchaseResult.status === "fulfilled" ? purchaseResult.value : null;

      const segmentation =
        segmentationResult.status === "fulfilled"
          ? segmentationResult.value
          : null;

      const currentProducts =
        Array.isArray(productList) && productList.length > 0
          ? productList
          : await loadProducts();

      const activeProducts = currentProducts.filter(
        (product) => product.is_active,
      );

      const demandResults = await Promise.allSettled(
        activeProducts.map(async (product) => {
          const result = await apiRequest(
            `${API}/ai/demand-forecast/${product.product_id}?forecast_days=7`,
          );

          return {
            ...(result.forecast || {}),
            success: result.success,
            prediction_available: result.prediction_available === true,
            message: result.message || "",
            product_id: product.product_id,
            product_name: result.forecast?.product_name || product.product_name,
          };
        }),
      );

      const demand = demandResults.map((item, index) => {
        if (item.status === "fulfilled") {
          return item.value;
        }

        return {
          product_id: activeProducts[index].product_id,
          product_name: activeProducts[index].product_name,
          success: false,
          prediction_available: false,
          message: item.reason?.message || "Forecast request failed.",
        };
      });

      let recommendations = null;

      if (activeProducts.length > 0) {
        try {
          const firstProduct = activeProducts[0];

          recommendations = await apiRequest(
            `${API}/recommendations/${firstProduct.product_id}?limit=4`,
          );

          recommendations.source_product = firstProduct.product_name;
        } catch (recommendationError) {
          console.warn(
            "Recommendations unavailable:",
            recommendationError.message,
          );
        }
      }

      setAiInsights({
        purchase,
        segmentation,
        demand,
        recommendations,
      });

      const coreErrors = [purchaseResult, segmentationResult].some(
        (result) => result.status === "rejected",
      );

      if (coreErrors) {
        setAiError(
          "One or more AI services could not be loaded. Check backend logs and account permissions.",
        );
      }
    } catch (err) {
      setAiError(err.message || "Unable to load AI insights.");
    } finally {
      setAiLoading(false);
    }
  }

  async function refreshData() {
    setError("");
    try {
      await Promise.all([loadOrders(), loadProducts()]);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refreshData();
  }, [token]);

  function selectOrder(order) {
    setOrderId(String(order.order_id));
    setTrackingNumber(order.tracking_number || "");
    setDeliveryPartner(order.delivery_partner || "");
    setDeliveryDate(
      order.estimated_delivery_date
        ? order.estimated_delivery_date.slice(0, 10)
        : "",
    );
    setStatus(
      ["processing", "shipped", "delivered"].includes(order.order_status)
        ? order.order_status
        : "processing",
    );
    setActiveSection("orders");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function updateStatus(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ order_status: status }),
      });
      setMessage(data.message);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateShipment(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest(`${API}/orders/${orderId}/shipment`, {
        method: "PATCH",
        body: JSON.stringify({
          tracking_number: trackingNumber,
          delivery_partner: deliveryPartner,
          estimated_delivery_date: deliveryDate || null,
        }),
      });
      setMessage(data.message);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleProductChange(event) {
    const { name, value } = event.target;

    const allowedFields = [
      "product_name",
      "description",
      "price",
      "stock_quantity",
    ];

    if (!allowedFields.includes(name)) {
      return;
    }

    setProductForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleImageSelect(event) {
    const file = event.target.files?.[0];
    setError("");
    setMessage("");
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("Please select a JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }
    setSelectedImage(file);
  }

  async function uploadImage() {
    if (!selectedImage) throw new Error("Please select an image first.");
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedImage);
      const response = await fetch(`${API}/images/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Image upload failed");

      const imageUrl = data.image_url.startsWith("http")
        ? data.image_url
        : `${SERVER}${data.image_url}`;

      setProductForm((previous) => ({ ...previous, image_url: imageUrl }));
      setSelectedImage(null);
      return imageUrl;
    } finally {
      setUploadingImage(false);
    }
  }

  function selectProduct(product) {
    setEditingProductId(product.product_id);
    setProductForm({
      product_name: product.product_name || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      stock_quantity: String(product.stock_quantity ?? ""),
      image_url: product.image_url || "",
    });
    setSelectedImage(null);
    setMessage("");
    setError("");
    setActiveSection("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetProductForm() {
    setEditingProductId(null);
    setProductForm(emptyProduct);
    setSelectedImage(null);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      let imageUrl = productForm.image_url.trim() || null;
      if (selectedImage) imageUrl = await uploadImage();

      const body = {
        product_name: productForm.product_name.trim(),
        description: productForm.description,
        price: Number(productForm.price),
        stock_quantity: Number(productForm.stock_quantity),
        image_url: imageUrl,
      };

      if (editingProductId) {
        await apiRequest(`${API}/products/admin/${editingProductId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setMessage("Product updated successfully!");
      } else {
        await apiRequest(`${API}/products/admin/create`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setMessage("Product created successfully!");
      }
      resetProductForm();
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleProduct(product) {
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const nextStatus = !product.is_active;
      await apiRequest(
        `${API}/products/admin/${product.product_id}/active?is_active=${nextStatus}`,
        { method: "PATCH" },
      );
      setMessage(
        nextStatus
          ? "Product activated successfully!"
          : "Product deactivated successfully!",
      );
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const activeProducts = products.filter((product) => product.is_active).length;
  const inactiveProducts = products.length - activeProducts;
  const totalRevenue = orders
    .filter((order) =>
      ["paid", "processing", "shipped", "delivered"].includes(
        (order.order_status || "").toLowerCase(),
      ),
    )
    .reduce((sum, order) => sum + Number(order.total_amount || 0), 0);

  const formatMoney = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    });
  const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(`${date}T00:00:00`);

    return parsedDate
      .toLocaleDateString("en-GB", {
        day: "numeric",
        month: "numeric",
      })
      .replaceAll("/", "-");
  };
  function goToSection(section) {
    setActiveSection(section);
    setMessage("");
    setError("");
    if (section === "ai") loadAIInsights();
    if (section === "payment-risk") loadPaymentRiskRecords();
    if (section === "sales-history") loadSalesHistory();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">S</div>
          <div>
            <strong>
              Smart<span>AI</span>
            </strong>
            <small>ADMIN PANEL</small>
          </div>
        </div>

        <div className="admin-sidebar-label">WORKSPACE</div>

        <button
          className={`admin-side-link ${activeSection === "overview" ? "active" : ""}`}
          onClick={() => goToSection("overview")}
        >
          <span>▦</span> Overview
        </button>
        <button
          className={`admin-side-link ${activeSection === "products" ? "active" : ""}`}
          onClick={() => goToSection("products")}
        >
          <span>▣</span> Products
        </button>
        <button
          className={`admin-side-link ${activeSection === "orders" ? "active" : ""}`}
          onClick={() => goToSection("orders")}
        >
          <span>▤</span> Orders
        </button>
        <button
          className={`admin-side-link ${activeSection === "sales-history" ? "active" : ""}`}
          onClick={() => goToSection("sales-history")}
        >
          <span>▥</span> Sales History
        </button>
        <button
          className={`admin-side-link ${activeSection === "ai" ? "active" : ""}`}
          onClick={() => goToSection("ai")}
        >
          <span>✧</span> AI Insights
        </button>
        <button
          className={`admin-side-link ${activeSection === "payment-risk" ? "active" : ""}`}
          onClick={() => goToSection("payment-risk")}
        >
          <span>▤</span> Payment Risk Records
        </button>

        <div className="admin-sidebar-bottom">
          <button className="admin-back-button" onClick={onBack}>
            ← Back to Store
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar-kicker">SMART AI MANAGEMENT</span>
            <h1>
              {activeSection === "overview"
                ? "Dashboard Overview"
                : activeSection === "products"
                  ? "Product Management"
                  : activeSection === "orders"
                    ? "Order Management"
                    : activeSection === "sales-history"
                      ? "Sales History"
                      : activeSection === "payment-risk"
                        ? "Payment Risk Records"
                        : "AI Insights"}
            </h1>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-online-indicator">
              <i /> Admin workspace
            </span>
            <button
              className="admin-refresh-button"
              onClick={() => {
                if (activeSection === "ai") loadAIInsights();
                else if (activeSection === "payment-risk")
                  loadPaymentRiskRecords();
                else if (activeSection === "sales-history") loadSalesHistory();
                else refreshData();
              }}
              disabled={loading || aiLoading || salesLoading || riskLoading}
            >
              ↻ Refresh
            </button>
          </div>
        </header>

        {message && (
          <motion.div
            className="admin-alert admin-alert-success"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            ✓ {message}
          </motion.div>
        )}
        {error && (
          <motion.div
            className="admin-alert admin-alert-error"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            ⚠ {error}
          </motion.div>
        )}

        {activeSection === "overview" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-welcome-banner">
              <div>
                <span>YOUR STORE AT A GLANCE</span>
                <h2>Welcome to Smart AI</h2>
                <p>
                  Manage your products, customer orders and deliveries from one
                  place.
                </p>
                <button onClick={() => goToSection("products")}>
                  Manage Products →
                </button>
              </div>
              <div className="admin-welcome-art">📊</div>
            </div>
            <div className="admin-stat-grid">
              <div className="admin-stat-card">
                <span>Total Products</span>
                <strong>{products.length}</strong>
                <small>Products in catalogue</small>
              </div>
              <div className="admin-stat-card">
                <span>Active Products</span>
                <strong>{activeProducts}</strong>
                <small>Available in store</small>
              </div>
              <div className="admin-stat-card">
                <span>Total Orders</span>
                <strong>{orders.length}</strong>
                <small>Customer orders</small>
              </div>
              <div className="admin-stat-card">
                <span>Order Value</span>
                <strong className="admin-stat-money">
                  {formatMoney(totalRevenue)}
                </strong>
                <small>Paid and active order value</small>
              </div>
            </div>
            <div className="admin-overview-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Recent Orders</h3>
                    <p>Latest customer purchases</p>
                  </div>
                  <button onClick={() => goToSection("orders")}>
                    View all →
                  </button>
                </div>
                {orders.length === 0 ? (
                  <div className="admin-empty-state">
                    No customer orders found.
                  </div>
                ) : (
                  <div className="admin-recent-orders">
                    {orders.slice(0, 5).map((order) => (
                      <div className="admin-recent-order" key={order.order_id}>
                        <div className="admin-order-avatar">📦</div>
                        <div className="admin-recent-order-info">
                          <strong>{order.order_number}</strong>
                          <small>Order #{order.order_id}</small>
                        </div>
                        <div className="admin-recent-order-end">
                          <strong>{formatMoney(order.total_amount)}</strong>
                          <span
                            className={`admin-status-pill status-${(order.order_status || "pending").toLowerCase()}`}
                          >
                            {order.order_status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <section className="admin-panel admin-quick-panel">
                <h3>Quick Actions</h3>
                <p>Jump straight into common tasks.</p>
                <button
                  onClick={() => {
                    resetProductForm();
                    goToSection("products");
                  }}
                >
                  <span>＋</span>
                  <div>
                    <strong>Add a Product</strong>
                    <small>Create a new store listing</small>
                  </div>
                  →
                </button>
                <button onClick={() => goToSection("orders")}>
                  <span>▤</span>
                  <div>
                    <strong>Manage Orders</strong>
                    <small>Update status and shipments</small>
                  </div>
                  →
                </button>
                <button onClick={refreshData} disabled={loading}>
                  <span>↻</span>
                  <div>
                    <strong>Refresh Data</strong>
                    <small>Reload products and orders</small>
                  </div>
                  →
                </button>
                <button onClick={() => goToSection("sales-history")}>
                  <span>▥</span>
                  <div>
                    <strong>Sales History</strong>
                    <small>View confirmed sales data</small>
                  </div>
                  →
                </button>
              </section>
            </div>
          </motion.section>
        )}

        {activeSection === "sales-history" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-section-intro">
              <div>
                <p>
                  Sales statistics calculated from confirmed orders only.
                  Pending orders are excluded.
                </p>
              </div>
              <button
                className="admin-refresh-button"
                onClick={loadSalesHistory}
                disabled={salesLoading}
              >
                {salesLoading ? "Loading..." : "Refresh Sales Data"}
              </button>
            </div>

            {salesError && (
              <div className="admin-alert admin-alert-error">{salesError}</div>
            )}
            {salesLoading && !salesHistory && (
              <div className="admin-empty-state">Loading sales history...</div>
            )}

            {salesHistory && (
              <>
                <div className="admin-stat-grid">
                  <div className="admin-stat-card">
                    <span>Confirmed Orders</span>
                    <strong>{salesHistory.summary?.total_orders ?? 0}</strong>
                    <small>Paid, processing, shipped and delivered</small>
                  </div>

                  <div className="admin-stat-card">
                    <span>Units Sold</span>
                    <strong>
                      {salesHistory.summary?.total_units_sold ?? 0}
                    </strong>
                    <small>Confirmed product quantities</small>
                  </div>

                  <div className="admin-stat-card">
                    <span>Confirmed Revenue</span>
                    <strong className="admin-stat-money">
                      {formatMoney(salesHistory.summary?.total_revenue)}
                    </strong>
                    <small>From confirmed order items</small>
                  </div>
                </div>

                {/* DAILY REVENUE LINE GRAPH */}
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Daily Revenue Line Graph</h3>
                      <p>Daily sales revenue over time.</p>
                    </div>
                  </div>

                  {salesHistory.daily_sales?.length > 0 ? (
                    <div style={{ width: "100%", overflowX: "auto" }}>
                      {(() => {
                        const data = [...salesHistory.daily_sales].sort(
                          (a, b) =>
                            new Date(a.date).getTime() -
                            new Date(b.date).getTime(),
                        );

                        const width = Math.max(data.length * 75, 500);
                        const height = 300;
                        const left = 75;
                        const right = 30;
                        const top = 25;
                        const bottom = 65;

                        const maxRevenue = Math.max(
                          ...data.map((day) => Number(day.revenue || 0)),
                          1,
                        );

                        const points = data.map((day, index) => {
                          const x =
                            data.length === 1
                              ? (left + width - right) / 2
                              : left +
                                (index / (data.length - 1)) *
                                  (width - left - right);

                          const y =
                            top +
                            (1 - Number(day.revenue || 0) / maxRevenue) *
                              (height - top - bottom);

                          return { x, y, day };
                        });

                        const linePoints = points
                          .map((point) => `${point.x},${point.y}`)
                          .join(" ");

                        return (
                          <svg
                            viewBox={`0 0 ${width} ${height}`}
                            style={{
                              width: "100%",
                              minWidth: "500px",
                              height: "300px",
                              display: "block",
                            }}
                            role="img"
                            aria-label="Daily sales revenue line graph"
                          >
                            {/* Horizontal grid lines and revenue labels */}
                            {[0, 1, 2, 3, 4].map((step) => {
                              const y =
                                top + step * ((height - top - bottom) / 4);

                              const value = maxRevenue * (1 - step / 4);

                              return (
                                <g key={step}>
                                  <line
                                    x1={left}
                                    y1={y}
                                    x2={width - right}
                                    y2={y}
                                    stroke="#e5e7eb"
                                    strokeDasharray="4 4"
                                  />

                                  <text
                                    x={left - 10}
                                    y={y + 4}
                                    textAnchor="end"
                                    fontSize="11"
                                    fill="#777"
                                  >
                                    {value >= 1000
                                      ? `₹${(value / 1000).toFixed(1)}k`
                                      : `₹${value.toFixed(0)}`}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Revenue line */}
                            <polyline
                              points={linePoints}
                              fill="none"
                              stroke="#5478d4"
                              strokeWidth="3"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />

                            {/* Data points and date labels */}
                            {points.map((point) => (
                              <g key={point.day.date}>
                                <circle
                                  cx={point.x}
                                  cy={point.y}
                                  r="5"
                                  fill="#5478d4"
                                  stroke="#ffffff"
                                  strokeWidth="2"
                                >
                                  <title>
                                    {`${point.day.date}: ${formatMoney(
                                      point.day.revenue,
                                    )}`}
                                  </title>
                                </circle>

                                <text
                                  x={point.x}
                                  y={height - 25}
                                  textAnchor="middle"
                                  fontSize="11"
                                  fill="#777"
                                >
                                  {formatDate(point.day.date)}
                                </text>
                              </g>
                            ))}
                          </svg>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="admin-empty-state">
                      No daily revenue data available.
                    </div>
                  )}
                </section>

                {/* PRODUCT-WISE SALES TABLE */}
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Product-wise Sales</h3>
                      <p>Confirmed quantity and revenue for each product.</p>
                    </div>
                  </div>

                  {salesHistory.products?.length ? (
                    <div className="sales-table-wrapper">
                      <table className="sales-table">
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Units Sold</th>
                            <th>Revenue</th>
                            <th>Sales Days</th>
                            <th>First Sale</th>
                            <th>Last Sale</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salesHistory.products.map((product) => (
                            <tr key={product.product_id}>
                              <td>{product.product_name}</td>
                              <td>{product.total_units_sold}</td>
                              <td>{formatMoney(product.total_revenue)}</td>
                              <td>{product.sales_days}</td>
                              <td>{formatDate(product.first_sale)}</td>
                              <td>{formatDate(product.last_sale)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="admin-empty-state">
                      No product sales records yet.
                    </div>
                  )}
                </section>

                {/* DAILY SALES TABLE */}
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Daily Sales</h3>
                      <p>Confirmed order activity grouped by date.</p>
                    </div>
                  </div>

                  {salesHistory.daily_sales?.length ? (
                    <div className="sales-table-wrapper">
                      <table className="sales-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Orders</th>
                            <th>Units Sold</th>
                            <th>Revenue</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salesHistory.daily_sales.map((day) => (
                            <tr key={day.date}>
                              <td>{formatDate(day.date)}</td>
                              <td>{day.total_orders}</td>
                              <td>{day.units_sold}</td>
                              <td>{formatMoney(day.revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="admin-empty-state">
                      No daily sales records yet.
                    </div>
                  )}
                </section>
              </>
            )}

            {!salesLoading && !salesError && !salesHistory && (
              <div className="admin-empty-state">
                Sales history has not been loaded yet.
              </div>
            )}
          </motion.section>
        )}

        {activeSection === "products" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-section-intro">
              <div>
                <p>
                  Add new products, update listings and manage stock
                  availability.
                </p>
              </div>
              <span className="admin-section-count">
                {products.length} products
              </span>
            </div>

            <section className="admin-panel admin-form-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>
                    {editingProductId ? "Edit Product" : "Add New Product"}
                  </h3>
                  <p>
                    {editingProductId
                      ? "Update the selected product details."
                      : "Enter product information to add it to your store."}
                  </p>
                </div>
                {editingProductId && (
                  <span className="admin-edit-label">
                    Editing #{editingProductId}
                  </span>
                )}
              </div>

              <form className="admin-product-form" onSubmit={saveProduct}>
                <div className="admin-form-grid">
                  <div className="admin-field admin-field-full">
                    <label>Product Name</label>
                    <input
                      name="product_name"
                      value={productForm.product_name}
                      onChange={handleProductChange}
                      minLength="2"
                      maxLength="200"
                      placeholder="Enter product name"
                      required
                    />
                  </div>

                  <div className="admin-field admin-field-full">
                    <label>Description</label>
                    <textarea
                      name="description"
                      value={productForm.description}
                      onChange={handleProductChange}
                      placeholder="Describe your product..."
                      rows="4"
                    />
                  </div>

                  <div className="admin-field">
                    <label>Price (₹)</label>
                    <input
                      name="price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={productForm.price}
                      onChange={handleProductChange}
                      placeholder="0.00"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label>Stock Quantity</label>
                    <input
                      name="stock_quantity"
                      type="number"
                      min="0"
                      step="1"
                      value={productForm.stock_quantity}
                      onChange={handleProductChange}
                      placeholder="Available quantity"
                      required
                    />
                  </div>
                </div>

                <div className="admin-upload-area">
                  <div>
                    <strong>Product Image</strong>
                    <p>Choose a JPG, PNG or WEBP image. Maximum size: 5 MB.</p>
                  </div>
                  <label className="admin-upload-button">
                    <span>↑</span> Choose Image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageSelect}
                    />
                  </label>
                </div>

                {(selectedImage || productForm.image_url) && (
                  <div className="admin-image-preview">
                    <img
                      src={
                        selectedImage
                          ? URL.createObjectURL(selectedImage)
                          : getSafeImageUrl(productForm.image_url)
                      }
                      alt="Product preview"
                    />
                    <div>
                      <strong>
                        {selectedImage
                          ? selectedImage.name
                          : "Current product image"}
                      </strong>
                      <small>
                        {selectedImage
                          ? "Selected image ready to upload"
                          : "Existing image"}
                      </small>
                    </div>
                    {selectedImage && (
                      <button
                        type="button"
                        onClick={() => setSelectedImage(null)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}

                <div className="admin-form-actions">
                  <button
                    type="submit"
                    className="admin-primary-button"
                    disabled={loading || uploadingImage}
                  >
                    {uploadingImage
                      ? "Uploading Image..."
                      : loading
                        ? "Saving..."
                        : editingProductId
                          ? "Save Changes"
                          : "＋ Add Product"}
                  </button>

                  {editingProductId && (
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={resetProductForm}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </section>

            <div className="admin-panel-heading admin-list-heading">
              <div>
                <h3>All Products</h3>
                <p>Manage your existing store catalogue.</p>
              </div>
              <span className="admin-section-count">
                {activeProducts} active · {inactiveProducts} inactive
              </span>
            </div>

            {products.length === 0 ? (
              <div className="admin-empty-state">
                No products found. Add your first product above.
              </div>
            ) : (
              <div className="admin-product-grid">
                {products.map((product) => (
                  <motion.article
                    className="admin-product-card"
                    key={product.product_id}
                    whileHover={{ y: -4 }}
                  >
                    <div className="admin-product-card-image">
                      {product.image_url ? (
                        <img
                          src={getSafeImageUrl(product.image_url)}
                          alt={product.product_name}
                        />
                      ) : (
                        <span>🛍️</span>
                      )}
                      <span
                        className={
                          product.is_active
                            ? "admin-product-active"
                            : "admin-product-inactive"
                        }
                      >
                        {product.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="admin-product-card-body">
                      <small>PRODUCT #{product.product_id}</small>
                      <h4>{product.product_name}</h4>
                      <div className="admin-product-meta">
                        <strong>{formatMoney(product.price)}</strong>
                        <span>{product.stock_quantity} in stock</span>
                      </div>
                      <div className="admin-product-actions">
                        <button
                          className="admin-edit-button"
                          type="button"
                          onClick={() => selectProduct(product)}
                          disabled={loading}
                        >
                          ✎ Edit
                        </button>
                        <button
                          className="admin-toggle-button"
                          type="button"
                          onClick={() => toggleProduct(product)}
                          disabled={loading}
                        >
                          {product.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </motion.section>
        )}

        {activeSection === "payment-risk" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-section-intro">
              <div>
                <p>
                  Review payment transactions screened by the rule-based payment
                  risk system. A risk flag is a signal for review, not proof of
                  fraud.
                </p>
              </div>
              <button
                className="admin-refresh-button"
                onClick={loadPaymentRiskRecords}
                disabled={riskLoading}
              >
                {riskLoading ? "Loading Records..." : "Refresh Payment Records"}
              </button>
            </div>

            {riskError && (
              <div className="admin-alert admin-alert-error">{riskError}</div>
            )}

            {riskLoading && (
              <div className="admin-empty-state">
                Loading payment risk records...
              </div>
            )}

            {!riskLoading &&
              paymentRiskData &&
              (() => {
                const results = paymentRiskData.results || [];
                const highRisk = results.filter(
                  (payment) => payment.risk_level === "High",
                ).length;
                const mediumRisk = results.filter(
                  (payment) => payment.risk_level === "Medium",
                ).length;
                const lowRisk = results.filter(
                  (payment) => payment.risk_level === "Low",
                ).length;
                const flagged = results.filter(
                  (payment) => payment.requires_review,
                );

                const visiblePayments =
                  fraudFilter === "review"
                    ? flagged
                    : fraudFilter === "high"
                      ? results.filter(
                          (payment) => payment.risk_level === "High",
                        )
                      : fraudFilter === "medium"
                        ? results.filter(
                            (payment) => payment.risk_level === "Medium",
                          )
                        : results;

                return (
                  <section className="admin-panel">
                    <div className="admin-panel-heading">
                      <div>
                        <h3>Payment Risk Overview</h3>
                        <p>
                          Payment risk screening results from your actual
                          payment records.
                        </p>
                      </div>
                    </div>

                    <div className="admin-stat-grid">
                      <div className="admin-stat-card">
                        <span>Payments Analyzed</span>
                        <strong>
                          {paymentRiskData.total_payments_analyzed ??
                            results.length}
                        </strong>
                      </div>
                      <div className="admin-stat-card">
                        <span>Requires Review</span>
                        <strong>
                          {paymentRiskData.flagged_payments ?? flagged.length}
                        </strong>
                      </div>
                      <div className="admin-stat-card">
                        <span>High Risk</span>
                        <strong>{highRisk}</strong>
                      </div>
                      <div className="admin-stat-card">
                        <span>Medium Risk</span>
                        <strong>{mediumRisk}</strong>
                      </div>
                      <div className="admin-stat-card">
                        <span>Low Risk</span>
                        <strong>{lowRisk}</strong>
                      </div>
                    </div>

                    <div className="admin-panel-heading">
                      <div>
                        <h4>Payment Risk Records</h4>
                        <p>
                          {flagged.length} payment(s) currently require human
                          review.
                        </p>
                      </div>
                    </div>

                    <div className="admin-fraud-filters">
                      <button
                        type="button"
                        className={fraudFilter === "all" ? "active" : ""}
                        onClick={() => setFraudFilter("all")}
                      >
                        All Payments
                      </button>
                      <button
                        type="button"
                        className={fraudFilter === "review" ? "active" : ""}
                        onClick={() => setFraudFilter("review")}
                      >
                        Requires Review
                      </button>
                      <button
                        type="button"
                        className={fraudFilter === "high" ? "active" : ""}
                        onClick={() => setFraudFilter("high")}
                      >
                        High Risk
                      </button>
                      <button
                        type="button"
                        className={fraudFilter === "medium" ? "active" : ""}
                        onClick={() => setFraudFilter("medium")}
                      >
                        Medium Risk
                      </button>
                    </div>

                    {visiblePayments.length ? (
                      visiblePayments.map((payment) => (
                        <div
                          className="admin-recent-order"
                          key={payment.payment_id}
                        >
                          <div className="admin-recent-order-info">
                            <strong>Payment #{payment.payment_id}</strong>
                            <small>
                              Order #{payment.order_id} ·{" "}
                              {formatMoney(payment.amount)}
                            </small>
                            <small>
                              Payment Status: {payment.payment_status}
                            </small>
                            <small>
                              Signature:{" "}
                              {payment.signature_verified
                                ? "Verified"
                                : "Not verified"}
                            </small>
                            <small>
                              {payment.reasons?.length
                                ? payment.reasons.join(" · ")
                                : "No risk rules triggered"}
                            </small>
                          </div>
                          <div className="admin-recent-order-end">
                            <strong>{payment.risk_score}/100</strong>
                            <span
                              className={`admin-status-pill ${
                                payment.risk_level === "High"
                                  ? "status-cancelled"
                                  : payment.risk_level === "Medium"
                                    ? "status-processing"
                                    : "status-delivered"
                              }`}
                            >
                              {payment.risk_level}
                            </span>
                            <small>
                              {payment.requires_review
                                ? "Review required"
                                : "No review required"}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="admin-empty-state">
                        No payments match this filter.
                      </div>
                    )}
                  </section>
                );
              })()}

            {!riskLoading && !paymentRiskData && !riskError && (
              <div className="admin-empty-state">
                Select Refresh Payment Records to load payment risk data.
              </div>
            )}
          </motion.section>
        )}

        {activeSection === "ai" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-section-intro">
              <div>
                <p>
                  AI-powered analysis based on the current data in your store.
                  These prototype results are informational and should not
                  replace business or fraud-review decisions.
                </p>
              </div>
              <button
                className="admin-refresh-button"
                onClick={() => loadAIInsights()}
                disabled={aiLoading}
              >
                {aiLoading ? "Loading AI..." : "Refresh AI Insights"}
              </button>
            </div>

            {aiError && (
              <div className="admin-alert admin-alert-error">{aiError}</div>
            )}

            {aiLoading && (
              <div className="admin-empty-state">Loading AI insights...</div>
            )}

            {!aiLoading && (
              <>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Top 5 Purchase Predictions</h3>
                      <p>
                        Customers ranked by their predicted purchase probability
                        for the next 30 days.
                      </p>
                    </div>
                  </div>

                  {aiInsights.purchase?.prediction_available &&
                  aiInsights.purchase.customers?.length > 0 ? (
                    <div className="ai-insight-content">
                      {[...aiInsights.purchase.customers]
                        .sort(
                          (a, b) =>
                            Number(b.purchase_probability || 0) -
                            Number(a.purchase_probability || 0),
                        )
                        .slice(0, 5)
                        .map((customer, index) => (
                          <div
                            className="ai-insight-row"
                            key={customer.user_id}
                          >
                            <div>
                              <strong>
                                {index + 1}. Customer #{customer.user_id}
                              </strong>
                              <p>Top-ranked potential customer</p>
                            </div>
                            <strong>
                              {(
                                Number(customer.purchase_probability || 0) * 100
                              ).toFixed(1)}
                              %
                            </strong>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="ai-empty-state">
                      <h3>Collecting Customer Purchase Data</h3>
                      <p>
                        Top customer predictions will appear when sufficient
                        historical customer activity is available.
                      </p>
                    </div>
                  )}
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Customer Segmentation</h3>
                      <p>
                        RFM analysis using customer recency, purchase frequency
                        and total spending.
                      </p>
                    </div>
                  </div>

                  {aiInsights.segmentation?.success &&
                  aiInsights.segmentation.customers?.length > 0 ? (
                    <div className="ai-insight-content">
                      <p>
                        Customers analyzed:{" "}
                        <strong>
                          {aiInsights.segmentation.total_customers}
                        </strong>
                      </p>

                      <div className="admin-stat-grid">
                        <div className="admin-stat-card">
                          <span>High Value</span>
                          <strong>
                            {aiInsights.segmentation.segments?.["High Value"] ||
                              0}
                          </strong>
                          <small>Strongest engagement group</small>
                        </div>
                        <div className="admin-stat-card">
                          <span>Regular</span>
                          <strong>
                            {aiInsights.segmentation.segments?.Regular || 0}
                          </strong>
                          <small>Moderate engagement group</small>
                        </div>
                        <div className="admin-stat-card">
                          <span>Occasional</span>
                          <strong>
                            {aiInsights.segmentation.segments?.Occasional || 0}
                          </strong>
                          <small>Less frequent purchases</small>
                        </div>
                      </div>

                      <h4>Customer Groups</h4>
                      {aiInsights.segmentation.customers.map((customer) => (
                        <div
                          className="admin-recent-order"
                          key={customer.user_id}
                        >
                          <div className="admin-recent-order-info">
                            <strong>{customer.customer_name}</strong>
                            <small>Customer #{customer.user_id}</small>
                            <small>
                              Last purchase: {customer.recency} days ago
                            </small>
                            <small>
                              Orders: {customer.frequency} · Total spent:{" "}
                              {formatMoney(customer.monetary)}
                            </small>
                          </div>
                          <div className="admin-recent-order-end">
                            <strong>{customer.segment_name}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="ai-empty-state">
                      <h3>Collecting Customer Purchase Data</h3>
                      <p>
                        Customer segmentation requires at least 10 customers
                        with valid purchase history.
                      </p>
                      <p>
                        Customers currently eligible:{" "}
                        <strong>
                          {aiInsights.segmentation?.total_customers ?? 0}
                        </strong>{" "}
                        / 10
                      </p>
                      <p>
                        {aiInsights.segmentation?.message ||
                          "Customer segmentation is currently unavailable."}
                      </p>
                    </div>
                  )}
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Demand Forecasting</h3>
                      <p>Estimated product demand for the next 7 days.</p>
                    </div>
                  </div>

                  {(() => {
                    const demand = aiInsights.demand || [];
                    const forecasts = demand.filter(
                      (item) => item.prediction_available === true,
                    );

                    return (
                      <>
                        <div className="admin-stat-grid">
                          <div className="admin-stat-card">
                            <span>Products Analysed</span>
                            <strong>{demand.length}</strong>
                          </div>
                          <div className="admin-stat-card">
                            <span>Forecasts Available</span>
                            <strong>{forecasts.length}</strong>
                          </div>
                        </div>

                        {forecasts.length > 0 ? (
                          <>
                            <div
                              style={{
                                margin: "22px 0",
                                padding: "18px",
                                border: "1px solid #e8e8e8",
                                borderRadius: "12px",
                              }}
                            >
                              <h4 style={{ margin: "0 0 6px" }}>
                                Highest Predicted Demand Products
                              </h4>
                              <p
                                style={{
                                  margin: "0 0 18px",
                                  color: "#777",
                                  fontSize: "13px",
                                }}
                              >
                                Forecast total for the next 7 days, ranked
                                highest first.
                              </p>

                              {[...forecasts]
                                .sort(
                                  (a, b) =>
                                    Number(b.total_predicted_demand || 0) -
                                    Number(a.total_predicted_demand || 0),
                                )
                                .slice(0, 8)
                                .map((item) => {
                                  const maxDemand = Math.max(
                                    ...forecasts.map((entry) =>
                                      Number(entry.total_predicted_demand || 0),
                                    ),
                                    1,
                                  );
                                  const demandValue = Number(
                                    item.total_predicted_demand || 0,
                                  );
                                  const barWidth = Math.max(
                                    2,
                                    (demandValue / maxDemand) * 100,
                                  );

                                  return (
                                    <div
                                      key={`chart-${item.product_id}`}
                                      style={{
                                        display: "grid",
                                        gridTemplateColumns:
                                          "minmax(100px, 1fr) minmax(100px, 2fr) 75px",
                                        gap: "12px",
                                        alignItems: "center",
                                        margin: "12px 0",
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: "13px",
                                          fontWeight: 600,
                                          overflowWrap: "anywhere",
                                        }}
                                      >
                                        {item.product_name}
                                      </span>
                                      <div
                                        style={{
                                          height: "12px",
                                          background: "#edf0f5",
                                          borderRadius: "20px",
                                          overflow: "hidden",
                                        }}
                                      >
                                        <div
                                          style={{
                                            width: `${barWidth}%`,
                                            height: "100%",
                                            background: "#5478d4",
                                            borderRadius: "20px",
                                          }}
                                        />
                                      </div>
                                      <strong
                                        style={{
                                          fontSize: "13px",
                                          textAlign: "right",
                                        }}
                                      >
                                        {demandValue.toFixed(1)} units
                                      </strong>
                                    </div>
                                  );
                                })}
                            </div>

                            <div className="admin-product-grid">
                              {forecasts.map((item) => (
                                <article
                                  className="admin-product-card"
                                  key={item.product_id}
                                >
                                  <div className="admin-product-card-body">
                                    <small>PRODUCT #{item.product_id}</small>
                                    <h4>{item.product_name}</h4>

                                    <div className="admin-product-meta">
                                      <strong>
                                        {Number(
                                          item.total_predicted_demand || 0,
                                        ).toFixed(1)}{" "}
                                        units
                                      </strong>
                                      <span>Next 7 days</span>
                                    </div>

                                    <p>
                                      Average daily demand:{" "}
                                      {(Array.isArray(
                                        item.predicted_daily_demand,
                                      )
                                        ? item.predicted_daily_demand.reduce(
                                            (sum, value) =>
                                              sum + Number(value || 0),
                                            0,
                                          ) /
                                          Math.max(
                                            item.predicted_daily_demand.length,
                                            1,
                                          )
                                        : Number(
                                            item.total_predicted_demand || 0,
                                          ) / 7
                                      ).toFixed(2)}{" "}
                                      units
                                    </p>
                                  </div>
                                </article>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="ai-empty-state">
                            <h3>Collecting Sales History</h3>
                            <p>
                              There is not enough historical sales data to
                              generate reliable product demand forecasts yet.
                            </p>
                            <p>
                              Products checked: <strong>{demand.length}</strong>
                            </p>
                            <p>
                              Forecasts available: <strong>0</strong>
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </section>
              </>
            )}
          </motion.section>
        )}

        {activeSection === "orders" && (
          <motion.section
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="admin-section-intro">
              <div>
                <p>
                  Review customer purchases, update order progress and manage
                  deliveries.
                </p>
              </div>
              <span className="admin-section-count">
                {orders.length} orders
              </span>
            </div>

            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>Customer Orders</h3>
                  <p>
                    Select an order to update its status or shipment
                    information.
                  </p>
                </div>
                <button
                  className="admin-refresh-button"
                  onClick={loadOrders}
                  disabled={loading}
                >
                  ↻ Refresh Orders
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="admin-empty-state">
                  No customer orders found.
                </div>
              ) : (
                <div className="admin-order-grid">
                  {orders.map((order) => (
                    <article className="admin-order-card" key={order.order_id}>
                      <div className="admin-order-card-top">
                        <div>
                          <small>ORDER NUMBER</small>
                          <h4>{order.order_number}</h4>
                        </div>
                        <span
                          className={`admin-status-pill status-${(
                            order.order_status || "pending"
                          ).toLowerCase()}`}
                        >
                          {order.order_status}
                        </span>
                      </div>

                      <div className="admin-order-total">
                        {formatMoney(order.total_amount)}
                      </div>

                      <div className="admin-order-details">
                        <p>
                          <strong>Order ID:</strong> {order.order_id}
                        </p>
                        <p>
                          <strong>Shipping Address:</strong>{" "}
                          {order.shipping_address}
                        </p>
                        <p>
                          <strong>Tracking:</strong>{" "}
                          {order.tracking_number || "Not added"}
                        </p>
                        <p>
                          <strong>Delivery Partner:</strong>{" "}
                          {order.delivery_partner || "Not assigned"}
                        </p>
                        <p>
                          <strong>Estimated Delivery:</strong>{" "}
                          {order.estimated_delivery_date || "Not available"}
                        </p>
                      </div>

                      <div className="admin-order-items">
                        <strong>Purchased Products</strong>
                        <ul>
                          {order.items.map((item, index) => (
                            <li key={`${item.product_id}-${index}`}>
                              {item.product_name} <span>× {item.quantity}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        className="admin-select-order-button"
                        onClick={() => selectOrder(order)}
                      >
                        Select This Order →
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <div className="admin-order-edit-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Update Order Status</h3>
                    <p>Change the progress of a selected order.</p>
                  </div>
                </div>

                <form className="admin-management-form" onSubmit={updateStatus}>
                  <div className="admin-field">
                    <label>Order ID</label>
                    <input
                      type="number"
                      min="1"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="Select an order or enter ID"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label>New Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                    </select>
                  </div>

                  <button
                    className="admin-primary-button"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? "Updating..." : "Update Status"}
                  </button>
                </form>
              </section>

              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Shipment Details</h3>
                    <p>Add tracking information for the customer.</p>
                  </div>
                </div>

                <form
                  className="admin-management-form"
                  onSubmit={updateShipment}
                >
                  <div className="admin-field">
                    <label>Order ID</label>
                    <input
                      type="number"
                      min="1"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="Select an order or enter ID"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label>Tracking Number</label>
                    <input
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Enter tracking number"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label>Delivery Partner</label>
                    <input
                      value={deliveryPartner}
                      onChange={(e) => setDeliveryPartner(e.target.value)}
                      placeholder="e.g. Blue Dart"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label>Estimated Delivery Date</label>
                    <input
                      type="date"
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                    />
                  </div>

                  <button
                    className="admin-primary-button"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? "Saving..." : "Save Shipment Details"}
                  </button>
                </form>
              </section>
            </div>
          </motion.section>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
