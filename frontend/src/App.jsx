
import "./index.css";

import Auth from "./Auth";
import Dashboard from "./Dashboard";
import ProductDetails from "./ProductDetails";
import Cart from "./Cart";
import MyOrders from "./MyOrders";
import Checkout from "./Checkout";
import OrderDetails from "./OrderDetails";
import AdminDashboard from "./AdminDashboard";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getProducts, API_BASE_URL } from "./api";

// Shared page transition so the same animation is used across the whole app.
function AnimatedPage({ page, children }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={page}
        className={`app-page-frame app-page-${page}`}
        initial={{ opacity: 0, y: 14, scale: 0.995 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.995 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        style={{ width: "100%", minHeight: "100vh" }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

function App() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortOption, setSortOption] = useState("default");

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productError, setProductError] = useState("");

  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [token, setToken] = useState(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutCart, setCheckoutCart] = useState(null);

  // Live results list shown while typing in the search box.
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const searchWrapRef = useRef(null);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.08 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: "easeOut" },
    },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.35 },
    },
    exit: { opacity: 0, y: 10 },
  };

  const categories = [
    "All",
    ...new Set(
      products
        .map((product) => product.category)
        .filter((category) => category && category.trim() !== "")
    ),
  ];

  const filteredProducts = products
    .filter((product) => {
      const matchesSearch = (product.product_name || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase());

      const matchesCategory =
        selectedCategory === "All" ||
        product.category === selectedCategory;

      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      switch (sortOption) {
        case "price-low":
          return Number(a.price) - Number(b.price);
        case "price-high":
          return Number(b.price) - Number(a.price);
        case "name-asc":
          return (a.product_name || "").localeCompare(b.product_name || "");
        case "name-desc":
          return (b.product_name || "").localeCompare(a.product_name || "");
        default:
          return 0;
      }
    });

  const resolveImageUrl = (product) =>
    product.image_url
      ? product.image_url.startsWith("/uploads/")
        ? `${API_BASE_URL}${product.image_url}`
        : product.image_url
      : null;

  const searchSuggestions = searchTerm.trim()
    ? products
        .filter((product) => {
          const term = searchTerm.trim().toLowerCase();

          return (
            (product.product_name || "").toLowerCase().includes(term) ||
            (product.category || "").toLowerCase().includes(term) ||
            (product.description || "").toLowerCase().includes(term)
          );
        })
        .slice(0, 6)
    : [];

  const openProductFromSearch = (product) => {
    if (!product) return;

    setSearchOpen(false);
    setSelectedProductId(product.product_id);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Escape") {
      setSearchOpen(false);
      setActiveSuggestion(0);
      return;
    }

    if (!searchOpen || searchSuggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestion((index) => (index + 1) % searchSuggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestion(
        (index) =>
          (index - 1 + searchSuggestions.length) % searchSuggestions.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      openProductFromSearch(
        searchSuggestions[activeSuggestion] || searchSuggestions[0],
      );
    }
  };

  useEffect(() => {
    if (!searchOpen) return;

    const handlePointerDown = (event) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target)
      ) {
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);

    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [searchOpen]);

  useEffect(() => {
    async function loadProducts() {
      try {
        const data = await getProducts();
        setProducts(data);
      } catch (error) {
        setProductError(error.message || "Unable to load products.");
      } finally {
        setLoadingProducts(false);
      }
    }

    loadProducts();
  }, []);

  useEffect(() => {
    if (!token) {
      setIsAdmin(false);
      return;
    }

    let active = true;

    async function checkUserRole() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          throw new Error("Unable to verify user role");
        }

        const user = await response.json();

        if (active) {
          setIsAdmin(user.role_id === 2);
        }
      } catch {
        if (active) setIsAdmin(false);
      }
    }

    checkUserRole();

    return () => {
      active = false;
    };
  }, [token]);

  const handleLogin = useCallback((accessToken) => {
    setToken(accessToken);
  }, []);

  const handleLogout = useCallback(() => {
    setToken(null);
    setIsAdmin(false);
    setShowAdmin(false);
    setShowCart(false);
    setShowOrders(false);
    setShowCheckout(false);
    setCheckoutCart(null);
    setSelectedOrderId(null);
    setSelectedProductId(null);
  }, []);

  if (!token) {
    return (
      <AnimatedPage page="auth">
        <div className="app auth-only-page">
          <Auth onLogin={handleLogin} />
        </div>
      </AnimatedPage>
    );
  }

  if (showAdmin && isAdmin) {
    return (
      <AnimatedPage page="admin">
        <AdminDashboard
          token={token}
          onBack={() => setShowAdmin(false)}
        />
      </AnimatedPage>
    );
  }

  if (selectedProductId !== null) {
    return (
      <AnimatedPage page="product-details">
        <ProductDetails
          productId={selectedProductId}
          onBack={() => setSelectedProductId(null)}
          token={token}
          onProductSelect={(nextProductId) =>
            setSelectedProductId(nextProductId)
          }
        />
      </AnimatedPage>
    );
  }

  if (selectedOrderId !== null) {
    return (
      <AnimatedPage page="order-details">
        <OrderDetails
          token={token}
          orderId={selectedOrderId}
          onBack={() => setSelectedOrderId(null)}
        />
      </AnimatedPage>
    );
  }

  if (showCart) {
    return (
      <AnimatedPage page="cart">
        <Cart
          token={token}
          onBack={() => setShowCart(false)}
          onCheckout={(currentCart) => {
            setCheckoutCart(currentCart);
            setShowCart(false);
            setShowCheckout(true);
          }}
        />
      </AnimatedPage>
    );
  }

  if (showCheckout) {
    return (
      <AnimatedPage page="checkout">
        <Checkout
          token={token}
          cart={checkoutCart}
          onBack={() => {
            setShowCheckout(false);
            setShowCart(true);
          }}
          onOrderPlaced={() => {
            setShowCheckout(false);
            setShowOrders(true);
          }}
        />
      </AnimatedPage>
    );
  }

  if (showOrders) {
    return (
      <AnimatedPage page="my-orders">
        <MyOrders
          token={token}
          onBack={() => setShowOrders(false)}
          onViewOrder={(orderId) => setSelectedOrderId(orderId)}
        />
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage page="storefront">
      <motion.div
        className="app storefront"
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        <motion.div className="store-topbar" variants={itemVariants}>
          <div className="store-topbar-inner">
            <span><b>✦</b> Quality products</span>
            <span><b>↺</b> Easy returns & support</span>
            <span><b>♢</b> Secure payments</span>
          </div>
        </motion.div>

        <motion.header className="store-navbar" variants={itemVariants}>
          <a
            href="#home"
            className="store-brand"
            onClick={() => {
              setSearchTerm("");
              setSelectedCategory("All");
            }}
          >
            <span className="store-brand-copy">
              <strong>Smart<span>AI</span></strong>
              <small>SMARTER SHOPPING</small>
            </span>
          </a>

          <div
            className="store-search-wrap store-header-search"
            ref={searchWrapRef}
          >
            <span className="search-symbol" aria-hidden="true">⌕</span>
            <input
              type="text"
              placeholder="Search products, brands and more..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setActiveSuggestion(0);
                setSearchOpen(true);
              }}
              onFocus={() => {
                if (searchTerm.trim() !== "") setSearchOpen(true);
              }}
              onKeyDown={handleSearchKeyDown}
              aria-label="Search products"
              autoComplete="off"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setActiveSuggestion(0);
                  setSearchOpen(false);
                }}
                aria-label="Clear search"
              >
                ×
              </button>
            )}

            <AnimatePresence>
              {searchOpen && searchTerm.trim() !== "" && (
                <motion.div
                  className="store-search-results"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  <div className="store-search-results-head">
                    <strong>
                      {searchSuggestions.length === 1
                        ? "1 product"
                        : `${searchSuggestions.length} products`}
                    </strong>
                    <small>for “{searchTerm.trim()}”</small>
                  </div>

                  {searchSuggestions.length > 0 ? (
                    <ul className="store-search-results-list">
                      {searchSuggestions.map((product, index) => {
                        const imageUrl = resolveImageUrl(product);

                        return (
                          <li key={product.product_id}>
                            <button
                              type="button"
                              className={
                                index === activeSuggestion
                                  ? "store-search-result active"
                                  : "store-search-result"
                              }
                              onMouseEnter={() => setActiveSuggestion(index)}
                              onClick={() => openProductFromSearch(product)}
                            >
                              <span className="store-search-result-image">
                                {imageUrl ? (
                                  <img src={imageUrl} alt="" />
                                ) : (
                                  <span
                                    className="store-search-result-fallback"
                                    aria-hidden="true"
                                  >
                                    AI
                                  </span>
                                )}
                              </span>
                              <span className="store-search-result-copy">
                                <strong>{product.product_name}</strong>
                                <small>
                                  {product.category || "General"}
                                  {" · "}
                                  {product.stock_quantity > 0
                                    ? "In stock"
                                    : "Out of stock"}
                                </small>
                              </span>
                              <span className="store-search-result-price">
                                ₹
                                {Number(product.price).toLocaleString("en-IN", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                              <span
                                className="store-search-result-arrow"
                                aria-hidden="true"
                              >
                                →
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="store-search-results-empty">
                      <strong>No matching products</strong>
                      <p>Try another word, or clear the search.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm("");
                          setActiveSuggestion(0);
                          setSearchOpen(false);
                          setSelectedCategory("All");
                        }}
                      >
                        Clear search
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="store-nav-actions">
            <motion.button
              className="store-nav-button"
              onClick={() => setShowOrders(true)}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              
              <span>My Orders</span>
            </motion.button>

            <motion.button
              className="store-nav-button store-cart-button"
              onClick={() => setShowCart(true)}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
             
              <span>Cart</span>
            </motion.button>

            {isAdmin && (
              <motion.button
                className="store-nav-button admin-nav-button"
                onClick={() => setShowAdmin(true)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
              >
                <span>Admin Dashboard</span>
              </motion.button>
            )}

            <motion.button
              className="store-logout-button"
              onClick={handleLogout}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              Log out
            </motion.button>
          </div>

          <nav className="store-nav-links" aria-label="Store navigation">
            <a href="#home" className="active">Home</a>
            <a href="#products">Shop</a>
            <a href="#products">New Arrivals</a>
            <a href="#profile">My Account</a>
          </nav>
        </motion.header>

        <main className="store-main">
          <motion.section
            className="store-hero"
            id="home"
            variants={itemVariants}
          >
            <div className="store-hero-content">
              <span className="store-hero-tag">QUALITY FOR EVERY DAY</span>
              <h1>
                Elevate Your
                <span> Everyday.</span>
              </h1>
              <p>
                Discover quality products across every category — thoughtfully
                selected for the way you live, only at Smart AI.
              </p>
              <motion.a
                href="#products"
                className="store-primary-button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.97 }}
              >
                Shop Now <span>→</span>
              </motion.a>
              <div className="store-hero-trust">
                <span><b>✓</b> Premium Quality</span>
                <span><b>✓</b> Great Prices</span>
                <span><b>✓</b> Secure Checkout</span>
              </div>
            </div>

            <motion.div
              className="store-hero-art"
              animate={{ y: [0, -7, 0] }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <div className="hero-art-glow" />
              <div className="hero-art-orbit hero-art-orbit-one" />
              <div className="hero-art-orbit hero-art-orbit-two" />
              <div className="hero-art-icon">
                <span>SMART</span>
                <strong>AI</strong>
                <small>LIVE BETTER</small>
              </div>
              <div className="store-hero-badge">
                <small>CURATED</small>
                <strong>PICKS</strong>
                <span>JUST FOR YOU</span>
              </div>
              <div className="hero-art-card hero-art-card-one">
                <span className="hero-art-line" />
                <div>
                  <strong>Smart choices</strong>
                  <small>Made simple</small>
                </div>
              </div>
              <div className="hero-art-card hero-art-card-two">
                <span className="hero-art-line" />
                <div>
                  <strong>Order tracking</strong>
                  <small>Stay updated</small>
                </div>
              </div>
            </motion.div>
          </motion.section>

          <motion.section className="store-benefits" variants={itemVariants}>
            <div>
              <span className="benefit-mark">01</span>
              <div><strong>Secure shopping</strong><small>Protected checkout</small></div>
            </div>
            <div>
              <span className="benefit-mark">02</span>
              <div><strong>Order tracking</strong><small>Follow your delivery</small></div>
            </div>
            <div>
              <span className="benefit-mark">03</span>
              <div><strong>Easy experience</strong><small>Shop with confidence</small></div>
            </div>
            <div>
              <span className="benefit-mark">04</span>
              <div><strong>Quality products</strong><small>Chosen for everyday life</small></div>
            </div>
          </motion.section>

          <motion.section
            className="store-products-section"
            id="products"
            variants={itemVariants}
          >
            <div className="store-section-heading">
              <div>
                <span className="store-section-kicker">CURATED FOR YOU</span>
                <h2>Top Picks For You</h2>
                <p>Discover quality finds for every part of your day.</p>
              </div>
              <span className="store-product-count">
                {filteredProducts.length} products
              </span>
            </div>

            <div className="store-filter-panel">
              <div className="store-filter-copy">
                <strong>Find your perfect pick</strong>
                <small>Filter the collection by category or price.</small>
              </div>
              <div className="store-sort-wrap">
                <label htmlFor="sort-products">Sort by</label>
                <select
                  id="sort-products"
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                >
                  <option value="default">Recommended</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="name-asc">Name: A to Z</option>
                  <option value="name-desc">Name: Z to A</option>
                </select>
              </div>
            </div>

            <div className="store-category-list">
              {categories.map((category) => (
                <motion.button
                  key={category}
                  className={
                    selectedCategory === category
                      ? "store-category-chip active"
                      : "store-category-chip"
                  }
                  onClick={() => setSelectedCategory(category)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {category}
                </motion.button>
              ))}
            </div>

            {loadingProducts && (
              <div className="store-loading">
                <div className="store-loader" />
                <p>Loading products...</p>
              </div>
            )}

            {!loadingProducts && productError && (
              <div className="store-error">
                <strong>Unable to load products</strong>
                <p>{productError}</p>
              </div>
            )}

            {!loadingProducts && !productError && (
              <>
                <motion.div className="store-product-grid" layout>
                  <AnimatePresence mode="popLayout">
                    {filteredProducts.map((product) => {
                      const imageUrl = resolveImageUrl(product);

                      return (
                        <motion.article
                          className="store-product-card"
                          key={product.product_id}
                          layout
                          variants={cardVariants}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          whileHover={{
                            y: -6,
                            boxShadow: "0 18px 40px rgba(31, 68, 50, 0.14)",
                          }}
                        >
                          <button
                            type="button"
                            className="store-product-image"
                            onClick={() =>
                              setSelectedProductId(product.product_id)
                            }
                            aria-label={`View ${product.product_name}`}
                          >
                            {imageUrl ? (
                              <motion.img
                                src={imageUrl}
                                alt={product.product_name}
                                whileHover={{ scale: 1.06 }}
                                transition={{ duration: 0.35 }}
                              />
                            ) : (
                              <span className="store-image-placeholder">
                                Image unavailable
                              </span>
                            )}
                            <span className="store-product-badge">
                              {product.category || "General"}
                            </span>
                            <span className="store-image-view">View details →</span>
                          </button>

                          <div className="store-product-info">
                            <span className="store-product-category">
                              {product.category || "General"}
                            </span>
                            <h3>{product.product_name}</h3>
                            <p className="store-product-description">
                              {product.description ||
                                "Discover this product from Smart AI."}
                            </p>
                            <div className="store-product-bottom">
                              <div>
                                <strong>
                                  ₹
                                  {Number(product.price).toLocaleString(
                                    "en-IN",
                                    {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    }
                                  )}
                                </strong>
                                <small
                                  className={
                                    product.stock_quantity > 0
                                      ? "store-in-stock"
                                      : "store-out-stock"
                                  }
                                >
                                  {product.stock_quantity > 0
                                    ? "In Stock"
                                    : "Out of Stock"}
                                </small>
                              </div>
                              <motion.button
                                className="store-view-button"
                                onClick={() =>
                                  setSelectedProductId(product.product_id)
                                }
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.96 }}
                                aria-label={`View ${product.product_name}`}
                              >
                                View →
                              </motion.button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>

                {filteredProducts.length === 0 && (
                  <div className="store-empty-results">
                    <span className="store-empty-icon" aria-hidden="true">⌕</span>
                    <h3>No matching products found</h3>
                    <p>Try another search or select a different category.</p>
                    <button
                      onClick={() => {
                        setSearchTerm("");
                        setSelectedCategory("All");
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </>
            )}
          </motion.section>

          <motion.section
            className="store-account-section"
            id="profile"
            variants={itemVariants}
          >
            <Dashboard token={token} onLogout={handleLogout} />
          </motion.section>
        </main>

        <footer className="store-footer">
          <div className="store-footer-main">
            <div className="store-footer-about">
              <div className="store-footer-brand">Smart<span>AI</span></div>
              <p>Quality products, thoughtful choices and a smarter way to shop.</p>
            </div>
            <div className="store-footer-links">
              <strong>Shop</strong>
              <a href="#products">All Products</a>
              <a href="#products">New Arrivals</a>
            </div>
            <div className="store-footer-links">
              <strong>Your Account</strong>
              <a href="#profile">My Account</a>
              <button type="button" onClick={() => setShowOrders(true)}>My Orders</button>
            </div>
          </div>
          <div className="store-footer-bottom">
            <small>© 2026 Smart AI. All rights reserved.</small>
            <small>Secure shopping. Better living.</small>
          </div>
        </footer>
      </motion.div>
    </AnimatedPage>
  );
}

export default App;
