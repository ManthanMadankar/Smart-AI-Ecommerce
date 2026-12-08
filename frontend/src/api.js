export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://smart-ai-backend-lddr.onrender.com";
function getErrorMessage(detail, fallback) {
  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item.msg || item.message || JSON.stringify(item))
      .join(", ");
  }

  if (detail && typeof detail === "object") {
    return (
      detail.message || detail.msg || detail.detail || JSON.stringify(detail)
    );
  }

  return fallback;
}
export async function registerUser(userData) {
  const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(getErrorMessage(data.detail, "Registration failed"));
  }

  return data;
}

export async function loginUser(credentials) {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(getErrorMessage(data.detail, "Login failed"));
  }

  return data;
}

export async function getMyProfile(token) {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load profile");
  }

  return data;
}

export async function getProducts() {
  const response = await fetch(`${API_BASE_URL}/api/products/`);

  if (!response.ok) {
    throw new Error("Unable to load products");
  }

  return await response.json();
}

export async function getProduct(productId) {
  const response = await fetch(`${API_BASE_URL}/api/products/${productId}`);

  if (!response.ok) {
    throw new Error("Unable to load product details");
  }

  return await response.json();
}

async function cartRequest(path, token, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Cart request failed");
  }

  return data;
}

export function getMyCart(token) {
  return cartRequest("/api/cart/", token);
}

export function addToCart(token, productId, quantity = 1) {
  return cartRequest("/api/cart/items", token, {
    method: "POST",
    body: JSON.stringify({
      product_id: productId,
      quantity: quantity,
    }),
  });
}

export function updateCartItem(token, cartItemId, quantity) {
  return cartRequest(`/api/cart/items/${cartItemId}`, token, {
    method: "PUT",
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItem(token, cartItemId) {
  return cartRequest(`/api/cart/items/${cartItemId}`, token, {
    method: "DELETE",
  });
}

export async function getMyOrders(token) {
  const response = await fetch(`${API_BASE_URL}/api/orders/`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Failed to load orders");
  }

  return data;
}

export async function checkoutOrder(token, shippingAddress) {
  const response = await fetch(`${API_BASE_URL}/api/orders/checkout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      shipping_address: shippingAddress,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Checkout failed");
  }

  return data;
}

export async function getOrderDetails(token, orderId) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Failed to load order details");
  }

  return data;
}

export async function createPaymentOrder(token, orderId) {
  const response = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ order_id: orderId }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Could not create payment order");
  }

  return data;
}

export async function verifyPayment(token, paymentResponse) {
  const response = await fetch(`${API_BASE_URL}/api/payments/verify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      razorpay_order_id: paymentResponse.razorpay_order_id,
      razorpay_payment_id: paymentResponse.razorpay_payment_id,
      razorpay_signature: paymentResponse.razorpay_signature,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Payment verification failed");
  }

  return data;
}
