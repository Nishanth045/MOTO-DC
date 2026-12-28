import { beforeRequest } from '../lib/readiness.js'
import axios from 'axios'
import { API_ORIGIN } from '../lib/apiOrigin.js'

export const API_BASE_URL = `${API_ORIGIN}/api/v1`.replace(/\/+$/, '')

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// Attach verified JWT bearer token (never inject spoofed demo headers)
apiClient.interceptors.request.use(
  async (config) => {
    await beforeRequest(config.signal)
    const token = localStorage.getItem('moto-dc-access-token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

export function unwrapApiData(payload) {
  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    return payload.data
  }
  return payload
}

// Handle responses and session expiry cleanly
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status
    const message =
      error.response?.data?.error?.message ||
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred'

    if (
      status === 401 &&
      window.location.pathname.startsWith('/admin') &&
      !window.location.pathname.includes('/login') &&
      !window.location.pathname.includes('/verify-otp')
    ) {
      localStorage.removeItem('moto-dc-access-token')
      localStorage.removeItem('moto-dc-refresh-token')
      localStorage.removeItem('moto-dc-account')
      window.location.href = '/admin/login'
    }

    const customErr = new Error(message)
    customErr.status = status
    customErr.code = error.response?.data?.error?.code
    customErr.response = error.response
    return Promise.reject(customErr)
  }
)

export const authApi = {
  register: (name, email, password) => apiClient.post('/auth/register', { name, email, password }),
  login: (email, password) => apiClient.post('/auth/login', { email, password }),
  forgotPassword: (email) => apiClient.post('/auth/forgot-password', { email }),
  resetPassword: (email, code, newPassword) =>
    apiClient.post('/auth/reset-password', { email, code, newPassword }),
  requestEmailOtp: (email) => apiClient.post('/auth/email-otp/request', { email }),
  verifyEmailOtp: (email, code) => apiClient.post('/auth/email-otp/verify', { email, code }),
  requestOtp: (phone) => apiClient.post('/auth/otp/request', { phone }),
  verifyOtp: (phone, code) => apiClient.post('/auth/otp/verify', { phone, code }),
  refresh: (refreshToken) => apiClient.post('/auth/refresh', { refreshToken }),
  logout: (refreshToken) => apiClient.post('/auth/logout', { refreshToken }),

  adminLogin: (email, password) => apiClient.post('/admin/auth/login', { email, password }),
  adminVerifyOtp: (email, otp) => apiClient.post('/admin/auth/verify-otp', { email, otp }),
  adminResendOtp: (email) => apiClient.post('/admin/auth/resend-otp', { email }),
  adminGetMe: () => apiClient.get('/admin/auth/me'),
  adminLogout: (refreshToken) => apiClient.post('/admin/auth/logout', { refreshToken }),
}

export const bikesApi = {
  getBrands: () => apiClient.get('/bikes/brands'),
  getBrand: (brandId) => apiClient.get(`/bikes/brands/${encodeURIComponent(brandId)}`),
  getModels: (brand) => apiClient.get('/bikes/models', { params: { brand } }),
  checkFitment: (params) => apiClient.get('/bikes/fitment/check', { params }),
  getFitments: (params) => apiClient.get('/admin/fitment', { params }),
  addFitment: (data) => apiClient.post('/admin/fitment', data),
  deleteFitment: (id) => apiClient.delete(`/admin/fitment/${encodeURIComponent(id)}`),
}

async function uploadBase64Image(file, scope = 'product') {
  const dataBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read selected image file'))
    reader.readAsDataURL(file)
  })
  return apiClient.post('/admin/upload', {
    filename: file.name,
    contentType: file.type,
    scope,
    dataBase64,
  })
}

export const productsApi = {
  getAll: (params) => apiClient.get('/products', { params }),
  getAdminAll: (params) => apiClient.get('/admin/products', { params }),
  getById: (id) => apiClient.get(`/products/${encodeURIComponent(id)}`),
  getReviews: (id) => apiClient.get(`/products/${encodeURIComponent(id)}/reviews`),
  createReview: (productId, data) => apiClient.post('/reviews', { productId, ...data }),

  create: (data) => apiClient.post('/admin/products', data),
  update: (id, data) => apiClient.put(`/admin/products/${encodeURIComponent(id)}`, data),
  delete: (id) => apiClient.delete(`/admin/products/${encodeURIComponent(id)}`),
  updateStatus: (id, status) => apiClient.patch(`/admin/products/${encodeURIComponent(id)}/status`, { status }),
  updateStock: (id, stock) => apiClient.patch(`/admin/products/${encodeURIComponent(id)}/stock`, { stock }),
  uploadImage: (file) => uploadBase64Image(file, 'product'),
}

export const heroBannersApi = {
  getPublic: () => apiClient.get('/hero-banners', { params: { _t: Date.now() } }),
  getAdmin: () => apiClient.get('/admin/hero-banners', { params: { _t: Date.now() } }),
  uploadImage: (file) => uploadBase64Image(file, 'hero-banner'),
  updateSlideImage: (slideId, image) =>
    apiClient.put(`/admin/hero-banners/${encodeURIComponent(slideId)}`, { image }),
  resetSlideImage: (slideId) =>
    apiClient.delete(`/admin/hero-banners/${encodeURIComponent(slideId)}`),
}

export const categoriesApi = {
  getAll: () => apiClient.get('/categories'),
  create: (data) => apiClient.post('/admin/categories', data),
  update: (id, data) => apiClient.put(`/admin/categories/${encodeURIComponent(id)}`, data),
  delete: (id) => apiClient.delete(`/admin/categories/${encodeURIComponent(id)}`),
}

export const cartApi = {
  get: () => apiClient.get('/cart'),
  addItem: (productId, quantity = 1) => apiClient.post('/cart/items', { productId, quantity }),
  updateItem: (productId, quantity) =>
    apiClient.patch(`/cart/items/${encodeURIComponent(productId)}`, { quantity }),
  removeItem: (productId) =>
    apiClient.delete(`/cart/items/${encodeURIComponent(productId)}`),
  clear: () => apiClient.delete('/cart'),
}

export const wishlistApi = {
  get: () => apiClient.get('/wishlist'),
  add: (productId) => apiClient.post(`/wishlist/${encodeURIComponent(productId)}`),
  remove: (productId) => apiClient.delete(`/wishlist/${encodeURIComponent(productId)}`),
}

export const ordersApi = {
  create: (data = {}) => apiClient.post('/orders', data),
  pay: (orderId, method) =>
    apiClient.post(`/orders/${encodeURIComponent(orderId)}/pay`, { method }),
  getMyOrders: () => apiClient.get('/orders/my-orders'),
  getById: (id) => apiClient.get(`/orders/${encodeURIComponent(id)}`),
  trackOrder: (orderNumber) =>
    apiClient.get(`/orders/track/${encodeURIComponent(orderNumber)}`),

  getAll: (params) => apiClient.get('/admin/orders', { params }),
  getAdminById: (id) => apiClient.get(`/admin/orders/${encodeURIComponent(id)}`),
  updateStatus: (id, status, extra = {}) =>
    apiClient.put(`/admin/orders/${encodeURIComponent(id)}/status`, { status, ...extra }),
  refund: (id, reason) => apiClient.post(`/admin/orders/${encodeURIComponent(id)}/refund`, { reason }),
}

export const usersApi = {
  getAll: (params) => apiClient.get('/admin/customers', { params }),
  getById: (id) => apiClient.get(`/admin/customers/${encodeURIComponent(id)}`),
  updateStatus: (id, status) => apiClient.patch(`/admin/customers/${encodeURIComponent(id)}/status`, { status }),
  updateRole: (id, role) => apiClient.patch(`/admin/customers/${encodeURIComponent(id)}/role`, { role }),
}

export const inventoryApi = {
  getStatus: () => apiClient.get('/admin/inventory'),
  getTransactions: (limit = 50) => apiClient.get('/admin/inventory/transactions', { params: { limit } }),
  adjustStock: (productId, newStock, reason, variantId = null) =>
    apiClient.post('/admin/inventory/adjust', {
      productId,
      newStock,
      reason,
      ...(variantId ? { variantId } : {}),
    }),
}

export const analyticsApi = {
  getOverview: () => apiClient.get('/admin/dashboard'),
  getAnalytics: () => apiClient.get('/admin/analytics'),
  getReports: () => apiClient.get('/admin/reports'),
}

export const settingsApi = {
  getSettings: () => apiClient.get('/admin/settings'),
  updateSettings: (data) => apiClient.put('/admin/settings', data),
  getPaymentMethods: () => apiClient.get('/admin/payment-methods'),
  togglePaymentMethod: (id) => apiClient.patch(`/admin/payment-methods/${encodeURIComponent(id)}/toggle`),
  getAuditLogs: (params) => apiClient.get('/admin/audit-logs', { params }),
  getPayments: (params) => apiClient.get('/admin/payments', { params }),
  getCoupons: () => apiClient.get('/admin/coupons'),
  createCoupon: (data) => apiClient.post('/admin/coupons', data),
  toggleCoupon: (id) => apiClient.patch(`/admin/coupons/${encodeURIComponent(id)}/toggle`),
  getReviews: (params) => apiClient.get('/admin/reviews', { params }),
  moderateReview: (id, approved) => apiClient.patch(`/admin/reviews/${encodeURIComponent(id)}`, { approved }),
}

export default apiClient
