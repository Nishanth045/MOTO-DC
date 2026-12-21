/**
 * adminApi.js — Frontend API client for admin authentication.
 *
 * All secrets stay on the backend. This module only sends/receives JSON.
 * The OTP is entered by the admin from their email — never returned by the API.
 */

import { API_ORIGIN } from './apiOrigin.js'
import { storeFetch } from './storeFetch.js'

const API = API_ORIGIN

// ─── Token helpers ────────────────────────────────────────────────────────────

export function getAdminToken() {
    return localStorage.getItem('moto-dc-access-token')
}

export function saveAdminSession(data) {
    if (data.accessToken) localStorage.setItem('moto-dc-access-token', data.accessToken)
    if (data.refreshToken) localStorage.setItem('moto-dc-refresh-token', data.refreshToken)
    if (data.user) localStorage.setItem('moto-dc-account', JSON.stringify(data.user))
}

export function clearAdminSession() {
    localStorage.removeItem('moto-dc-access-token')
    localStorage.removeItem('moto-dc-refresh-token')
    localStorage.removeItem('moto-dc-account')
}

export function getStoredAccount() {
    try {
        return JSON.parse(localStorage.getItem('moto-dc-account') || 'null')
    } catch {
        return null
    }
}

export function isAdminLoggedIn() {
    const token = getAdminToken()
    const account = getStoredAccount()
    return Boolean(token && (account?.role === 'ADMIN' || account?.role === 'SUPER_ADMIN'))
}

// ─── API calls ────────────────────────────────────────────────────────────────

async function adminRequest(path, options = {}) {
    const token = getAdminToken()
    const res = await storeFetch(`${API}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    })
    const result = await res.json().catch(() => null)
    if (!res.ok) {
        const msg =
            result?.error?.message ||
            (res.status >= 500
                ? 'The store server is unavailable. Please try again shortly.'
                : `Request failed (${res.status})`)
        const err = new Error(msg)
        err.code = result?.error?.code
        err.status = res.status
        throw err
    }
    return result
}

/**
 * Step 1 — Submit admin email + password.
 * Backend validates credentials and emails the OTP.
 * Returns { expiresIn, email } — NO OTP in response.
 */
export async function adminLogin(email, password) {
    return adminRequest('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    })
}

/**
 * Step 2 — Submit 6-digit OTP received via email.
 * Returns { user, accessToken, refreshToken, expiresIn } on success.
 */
export async function adminVerifyOtp(email, otp) {
    return adminRequest('/api/admin/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
    })
}

/**
 * Resend OTP to admin email (60-second cooldown enforced on frontend).
 */
export async function adminResendOtp(email) {
    return adminRequest('/api/admin/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
    })
}

/**
 * Verify stored JWT is valid — used by AdminProtectedRoute on mount.
 * Returns { id, email, role } or throws if unauthenticated.
 */
export async function adminGetMe() {
    return adminRequest('/api/admin/auth/me')
}

/**
 * Logout — revokes refresh token on backend, clears local storage.
 */
export async function adminLogout() {
    const refreshToken = localStorage.getItem('moto-dc-refresh-token')
    try {
        await adminRequest('/api/admin/auth/logout', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
        })
    } finally {
        clearAdminSession()
    }
}
