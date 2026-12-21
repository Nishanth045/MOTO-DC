import { API_ORIGIN } from './apiOrigin.js'
import { storeFetch } from './storeFetch.js'

function getAccessToken() {
    return localStorage.getItem('moto-dc-access-token')
}

function getRefreshToken() {
    return localStorage.getItem('moto-dc-refresh-token')
}

let refreshPromise = null

export async function refreshAccessToken() {
    const refreshToken = getRefreshToken()
    if (!refreshToken || refreshToken.length < 20) return null

    if (!refreshPromise) {
        refreshPromise = storeFetch(`${API_ORIGIN}/api/v1/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
        })
            .then(async (res) => {
                if (!res.ok) {
                    const error = new Error('Unable to refresh your session. Please try again shortly.')
                    error.status = res.status
                    throw error
                }
                const json = await res.json()
                if (json?.data?.accessToken) {
                    localStorage.setItem('moto-dc-access-token', json.data.accessToken)
                    if (json.data.refreshToken) {
                        localStorage.setItem('moto-dc-refresh-token', json.data.refreshToken)
                    }
                    if (json.data.user) {
                        localStorage.setItem('moto-dc-account', JSON.stringify(json.data.user))
                    }
                    return json.data.accessToken
                }
                return null
            })
            .catch((error) => {
                // Only an explicit authentication rejection invalidates the session.
                if (error.status !== 401) throw error
                localStorage.removeItem('moto-dc-access-token')
                localStorage.removeItem('moto-dc-refresh-token')
                localStorage.removeItem('moto-dc-account')
                return null
            })
            .finally(() => {
                refreshPromise = null
            })
    }

    return refreshPromise
}

async function performFetch(url, options) {
    return storeFetch(url, options)
}

export async function apiRequest(path, options = {}, retryOnUnauthorized = true) {
    const headers = new Headers(options.headers || {})
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json')
    }

    const accessToken = getAccessToken()
    if (accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`)
    }

    const response = await performFetch(`${API_ORIGIN}${path}`, { ...options, headers })

    if (response.status === 401 && retryOnUnauthorized && !path.includes('/auth/')) {
        const newToken = await refreshAccessToken()
        if (newToken) {
            headers.set('Authorization', `Bearer ${newToken}`)
            const retried = await performFetch(`${API_ORIGIN}${path}`, { ...options, headers })
            const retriedJson = await retried.json().catch(() => null)
            if (!retried.ok) {
                const err = new Error(retriedJson?.error?.message || 'Request failed')
                err.status = retried.status
                err.code = retriedJson?.error?.code
                throw err
            }
            return retriedJson?.data
        }
    }

    const result = await response.json().catch(() => null)
    if (!response.ok) {
        const err = new Error(result?.error?.message || 'The service is unavailable right now')
        err.status = response.status
        err.code = result?.error?.code
        throw err
    }

    return result?.data
}

// ─── Catalog, Brands, Models & Categories ────────────────────────────────────

/** @param {{ search?: string, category?: string, company?: string, model?: string, year?: string | number, variant?: string, productBrand?: string, helmetSize?: string, helmetType?: string, tyreSize?: string, tyrePosition?: string, tubeType?: string, lightType?: string, partType?: string, fitmentMode?: string, sort?: string, inStock?: boolean | string, minPrice?: number, maxPrice?: number, page?: number, limit?: number }} [params] */
export function getProducts(params = {}) {
    const query = new URLSearchParams()
    if (params.search) query.set('search', params.search)
    if (params.category) query.set('category', params.category)
    if (params.company) query.set('company', params.company)
    if (params.model) query.set('model', params.model)
    if (params.year) query.set('year', String(params.year))
    if (params.variant) query.set('variant', params.variant)
    if (params.productBrand) query.set('productBrand', params.productBrand)
    if (params.helmetSize) query.set('helmetSize', params.helmetSize)
    if (params.helmetType) query.set('helmetType', params.helmetType)
    if (params.tyreSize) query.set('tyreSize', params.tyreSize)
    if (params.tyrePosition) query.set('tyrePosition', params.tyrePosition)
    if (params.tubeType) query.set('tubeType', params.tubeType)
    if (params.lightType) query.set('lightType', params.lightType)
    if (params.partType) query.set('partType', params.partType)
    if (params.fitmentMode && params.fitmentMode !== 'all') query.set('fitmentMode', params.fitmentMode)
    if (params.sort) query.set('sort', params.sort)
    if (params.inStock === true || params.inStock === 'true') query.set('inStock', 'true')
    else if (params.inStock === false || params.inStock === 'false') query.set('inStock', 'false')
    if (params.minPrice !== undefined && params.minPrice !== '') query.set('minPrice', String(params.minPrice))
    if (params.maxPrice !== undefined && params.maxPrice !== '') query.set('maxPrice', String(params.maxPrice))
    if (params.page) query.set('page', String(params.page))
    if (params.limit) query.set('limit', String(params.limit))
    const qs = query.toString()
    return apiRequest(`/api/v1/products${qs ? `?${qs}` : ''}`)
}

export function getProductById(productId) {
    return apiRequest(`/api/v1/products/${encodeURIComponent(productId)}`)
}

export function getBikeBrands(includeModels = true) {
    return apiRequest(`/api/v1/bikes/brands?includeModels=${includeModels ? 'true' : 'false'}`)
}

export function getBikeBrand(brandId) {
    return apiRequest(`/api/v1/bikes/brands/${encodeURIComponent(brandId)}`)
}

export function getBikeModels(brand) {
    const qs = brand ? `?brand=${encodeURIComponent(brand)}` : ''
    return apiRequest(`/api/v1/bikes/models${qs}`)
}

export function getCategories() {
    return apiRequest('/api/v1/categories')
}

export function checkProductFitment({ productId, brand, model, year, variant }) {
    const query = new URLSearchParams()
    if (productId) query.set('productId', productId)
    if (brand) query.set('brand', brand)
    if (model) query.set('model', model)
    if (year) query.set('year', String(year))
    if (variant) query.set('variant', variant)
    return apiRequest(`/api/v1/bikes/fitment/check?${query.toString()}`)
}

// ─── Customer Auth & Profile ─────────────────────────────────────────────────

export function registerCustomer({ name, email, password, code }) {
    return apiRequest('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password, code }) })
}

export function loginCustomer({ email, password }) {
    return apiRequest('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export function getAuthCapabilities() {
    return apiRequest('/api/v1/auth/otp/capabilities')
}

export function requestCustomerEmailOtp(email) {
    return apiRequest('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
}

export function verifyCustomerEmailOtp(email, code) {
    return apiRequest('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code }) })
}

export function requestCustomerPhoneOtp(phone) {
    return apiRequest('/api/v1/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone }) })
}

export function verifyCustomerPhoneOtp(phone, code) {
    return apiRequest('/api/v1/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code }) })
}

export function requestPasswordReset(email) {
    return apiRequest('/api/v1/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
}

export function resetPasswordWithOtp({ email, code, newPassword }) {
    return apiRequest('/api/v1/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) })
}

export function logoutCustomer(refreshToken) {
    return apiRequest('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) })
}

export function getCustomerProfile() {
    return apiRequest('/api/v1/profile')
}

export function updateCustomerProfile(data) {
    return apiRequest('/api/v1/profile', { method: 'PATCH', body: JSON.stringify(data) })
}

// ─── Cart & Wishlist ─────────────────────────────────────────────────────────

export function getCart() {
    return apiRequest('/api/v1/cart')
}

export function addCartItem(productId, quantity = 1, variantId = null) {
    return apiRequest('/api/v1/cart/items', {
        method: 'POST',
        body: JSON.stringify({
            productId,
            quantity,
            ...(variantId ? { variantId } : {}),
        }),
    })
}

export function updateCartItem(productId, quantity, variantId = null) {
    return apiRequest(`/api/v1/cart/items/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
            quantity,
            ...(variantId ? { variantId } : {}),
        }),
    })
}

export function removeCartItem(productId, variantId = null) {
    const query = variantId ? `?variantId=${encodeURIComponent(variantId)}` : ''
    return apiRequest(`/api/v1/cart/items/${encodeURIComponent(productId)}${query}`, {
        method: 'DELETE',
    })
}

export function getWishlist() {
    return apiRequest('/api/v1/wishlist')
}

export function toggleWishlistItem(productId) {
    return apiRequest(`/api/v1/wishlist/${encodeURIComponent(productId)}`, {
        method: 'POST',
    })
}

export function removeWishlistItem(productId) {
    return apiRequest(`/api/v1/wishlist/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
    })
}

// ─── Addresses ───────────────────────────────────────────────────────────────

export function getAddresses() {
    return apiRequest('/api/v1/addresses')
}

export function createAddress(data) {
    return apiRequest('/api/v1/addresses', { method: 'POST', body: JSON.stringify(data) })
}

export function deleteAddress(id) {
    return apiRequest(`/api/v1/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

// ─── Orders & Payments (COD + Razorpay) ──────────────────────────────────────

export function previewOrder(payload) {
    return apiRequest('/api/v1/orders/preview', { method: 'POST', body: JSON.stringify(payload) })
}

export function createOrder(payload = {}, idempotencyKey = null) {
    return apiRequest('/api/v1/orders', {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
        body: JSON.stringify(payload),
    })
}

export function payOrder(orderId, method) {
    return apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method }),
    })
}

export function getMyOrders() {
    return apiRequest('/api/v1/orders/my-orders')
}

export function trackOrder(orderNumber) {
    return apiRequest(`/api/v1/orders/track/${encodeURIComponent(orderNumber)}`)
}

export function cancelOrder(orderId) {
    return apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' })
}

export function getPaymentConfig() {
    return apiRequest('/api/v1/payments/config')
}

export function createRazorpayOrder(orderId) {
    return apiRequest('/api/v1/payments/razorpay/order', {
        method: 'POST',
        body: JSON.stringify({ orderId }),
    })
}

export function verifyRazorpayPayment(payload) {
    return apiRequest('/api/v1/payments/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

// ─── Reviews & Admin ─────────────────────────────────────────────────────────

export function getAdminDashboard() {
    return apiRequest('/api/v1/admin/dashboard')
}

export function getProductReviews(productId) {
    return apiRequest(`/api/v1/products/${encodeURIComponent(productId)}/reviews`)
}

export function getMyReviews() {
    return apiRequest('/api/v1/reviews/mine')
}

export function createReview({ productId, rating, body }) {
    return apiRequest('/api/v1/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, rating, body }),
    })
}

export function updateReview(reviewId, { rating, body }) {
    return apiRequest(`/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'PUT',
        body: JSON.stringify({ rating, body }),
    })
}

export function deleteReview(reviewId) {
    return apiRequest(`/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
    })
}
