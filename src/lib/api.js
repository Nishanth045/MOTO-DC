const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function getAccessToken() {
    return localStorage.getItem('moto-dc-access-token')
}

export async function apiRequest(path, options = {}) {
    const headers = new Headers(options.headers || {})
    headers.set('Content-Type', 'application/json')

    const accessToken = getAccessToken()
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    else if (import.meta.env.DEV) headers.set('x-demo-user', 'demo-user')

    const response = await fetch(`${API_ORIGIN}${path}`, { ...options, headers })
    const result = await response.json().catch(() => null)

    if (!response.ok) {
        throw new Error(result?.error?.message || 'The service is unavailable right now')
    }

    return result?.data
}

/** @param {{ search?: string, category?: string, company?: string, model?: string }} [params] */
export function getProducts(params = {}) {
    const query = new URLSearchParams()
    if (params.search) query.set('search', params.search)
    if (params.category) query.set('category', params.category)
    if (params.company) query.set('company', params.company)
    if (params.model) query.set('model', params.model)
    const qs = query.toString()
    return apiRequest(`/api/v1/products${qs ? `?${qs}` : ''}`)
}

export function getCart() {
    return apiRequest('/api/v1/cart')
}

export function addCartItem(productId, quantity = 1) {
    return apiRequest('/api/v1/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
    })
}

export function removeCartItem(productId) {
    return apiRequest(`/api/v1/cart/items/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
    })
}

export function createOrder() {
    return apiRequest('/api/v1/orders', { method: 'POST', body: JSON.stringify({}) })
}

/** Simulate payment for an order */
export function payOrder(orderId, method) {
    return apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method }),
    })
}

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

