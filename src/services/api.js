import axios from 'axios'

// Centralized API configuration — supports VITE_API_URL or default local backend
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '')

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// Request interceptor: attach JWT bearer token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('moto-dc-access-token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    } else if (import.meta.env.DEV) {
      config.headers['x-demo-user'] = 'demo-user'
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: handle errors and session expiry
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status
    const message =
      error.response?.data?.error?.message ||
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred'

    // Auto-redirect to admin login on unauthorized admin requests
    if (
      (status === 401 || status === 403) &&
      (window.location.pathname.startsWith('/motodc-secure-admin') || window.location.pathname.startsWith('/admin')) &&
      !window.location.pathname.includes('/login') &&
      !window.location.pathname.includes('/otp')
    ) {
      localStorage.removeItem('moto-dc-access-token')
      localStorage.removeItem('moto-dc-account')
      window.location.href = '/motodc-secure-admin/login'
    }

    const customErr = new Error(message)
    customErr.status = status
    customErr.code = error.response?.data?.error?.code
    customErr.response = error.response
    return Promise.reject(customErr)
  }
)

// ─── AUTH APIS (Customer & Admin) ───────────────────────────────────────────
export const authApi = {
  // Customer Email OTP
  requestEmailOtp: (email) => apiClient.post('/auth/email-otp/request', { email }),
  verifyEmailOtp: (email, code) => apiClient.post('/auth/email-otp/verify', { email, code }),

  // Customer Phone OTP
  requestOtp: (phone) => apiClient.post('/auth/otp/request', { phone }),
  verifyOtp: (phone, code) => apiClient.post('/auth/otp/verify', { phone, code }),

  // Tokens
  refresh: (refreshToken) => apiClient.post('/auth/refresh', { refreshToken }),
  logout: (refreshToken) => apiClient.post('/auth/logout', { refreshToken }),

  // Admin 2-Step OTP Authentication
  adminLogin: (email, password) => apiClient.post('/admin/auth/login', { email, password }),
  adminVerifyOtp: (email, otp) => apiClient.post('/admin/auth/verify-otp', { email, otp }),
  adminResendOtp: (email) => apiClient.post('/admin/auth/resend-otp', { email }),
  adminGetMe: () => apiClient.get('/admin/auth/me'),
  adminLogout: (refreshToken) => apiClient.post('/admin/auth/logout', { refreshToken }),
}

// ─── BIKE FITMENT APIS ──────────────────────────────────────────────────────
export const bikesApi = {
  getBrands: () => apiClient.get('/bikes/brands'),
  getModels: (brand) => apiClient.get('/bikes/models', { params: { brand } }),
  getVariants: (model) => apiClient.get('/bikes/variants', { params: { model } }),
  checkFitment: (params) => apiClient.get('/fitment', { params }),
}

// ─── PRODUCTS APIS ──────────────────────────────────────────────────────────
export const productsApi = {
  getAll: (params) => apiClient.get('/products', { params }),
  getById: (id) => apiClient.get(`/products/${id}`),
  getReviews: (id) => apiClient.get(`/products/${id}/reviews`),
  createReview: (id, data) => apiClient.post(`/products/${id}/reviews`, data),

  // Admin Product Management
  create: (data) => apiClient.post('/admin/products', data),
  update: (id, data) => apiClient.put(`/admin/products/${id}`, data),
  delete: (id) => apiClient.delete(`/admin/products/${id}`),
  updateStatus: (id, status) => apiClient.patch(`/admin/products/${id}/status`, { status }),
  updateStock: (id, stock_quantity) =>
    apiClient.patch(`/admin/products/${id}/stock`, { stock_quantity, stock: stock_quantity }),
  uploadImages: (id, formData) =>
    apiClient.post(`/admin/products/${id}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteImage: (id, imageId) => apiClient.delete(`/admin/products/${id}/images/${imageId}`),
}

// ─── CATEGORIES APIS ────────────────────────────────────────────────────────
export const categoriesApi = {
  getAll: () => apiClient.get('/categories'),
  create: (data) => apiClient.post('/admin/categories', data),
  update: (id, data) => apiClient.put(`/admin/categories/${id}`, data),
  delete: (id) => apiClient.delete(`/admin/categories/${id}`),
}

// ─── CART / GARAGE APIS ─────────────────────────────────────────────────────
export const cartApi = {
  get: () => apiClient.get('/cart'),
  addItem: (productId, quantity = 1) => apiClient.post('/cart/items', { productId, quantity }),
  updateItem: (productId, quantity) =>
    apiClient.patch(`/cart/items/${encodeURIComponent(productId)}`, { quantity }),
  removeItem: (productId) =>
    apiClient.delete(`/cart/items/${encodeURIComponent(productId)}`),
  clear: () => apiClient.delete('/cart'),
}

// ─── WISHLIST APIS ──────────────────────────────────────────────────────────
export const wishlistApi = {
  get: () => apiClient.get('/wishlist'),
  add: (productId) => apiClient.post('/wishlist', { productId }),
  remove: (productId) => apiClient.delete(`/wishlist/${encodeURIComponent(productId)}`),
}

// ─── ORDERS & CHECKOUT APIS ─────────────────────────────────────────────────
export const ordersApi = {
  create: (data = {}) => apiClient.post('/orders', data),
  pay: (orderId, method, paymentDetails = {}) =>
    apiClient.post(`/orders/${encodeURIComponent(orderId)}/pay`, { method, paymentDetails }),
  getMyOrders: () => apiClient.get('/orders/my-orders'),
  getById: (id) => apiClient.get(`/orders/${encodeURIComponent(id)}`),
  trackOrder: (orderNumber) =>
    apiClient.get(`/orders/track/${encodeURIComponent(orderNumber)}`),

  // Admin Order Management
  getAll: (params) => apiClient.get('/admin/orders', { params }),
  updateStatus: (id, status) =>
    apiClient.patch(`/admin/orders/${encodeURIComponent(id)}/status`, { status }),
  updatePayment: (id, payment_status) =>
    apiClient.patch(`/admin/orders/${encodeURIComponent(id)}/payment`, {
      payment_status,
      paymentStatus: payment_status,
    }),
}

// ─── CUSTOMERS / USERS APIS ─────────────────────────────────────────────────
export const usersApi = {
  getAll: (params) => apiClient.get('/admin/customers', { params }),
  getById: (id) => apiClient.get(`/admin/customers/${id}`),
  updateStatus: (id, status) => apiClient.patch(`/admin/customers/${id}/status`, { status }),
  updateRole: (id, role) => apiClient.patch(`/admin/customers/${id}/role`, { role }),
  getSessions: (id) => apiClient.get(`/admin/customers/${id}/sessions`),
  getLoginHistory: (id) => apiClient.get(`/admin/customers/${id}/login-history`),
}

// ─── INVENTORY APIS ─────────────────────────────────────────────────────────
export const inventoryApi = {
  getStatus: () => apiClient.get('/admin/inventory'),
  adjustStock: (productId, newStock, reason) =>
    apiClient.post('/admin/inventory/adjust', { productId, newStock, reason }),
}

// ─── ANALYTICS APIS ─────────────────────────────────────────────────────────
export const analyticsApi = {
  getOverview: () => apiClient.get('/admin/dashboard'),
  getLogins: () => apiClient.get('/admin/analytics'),
  getPeakHours: () => apiClient.get('/admin/analytics'),
  getLiveUsers: () => apiClient.get('/admin/live-users'),
  getRevenue: () => apiClient.get('/admin/analytics'),
}

// ─── STORE SETTINGS & PAYMENT METHODS ───────────────────────────────────────
export const settingsApi = {
  getSettings: () => apiClient.get('/admin/settings'),
  updateSettings: (data) => apiClient.put('/admin/settings', data),
  getPaymentMethods: () => apiClient.get('/admin/payment-methods'),
  togglePaymentMethod: (id) => apiClient.patch(`/admin/payment-methods/${id}/toggle`),
  getAuditLogs: (params) => apiClient.get('/admin/audit-logs', { params }),
}

export default apiClient
