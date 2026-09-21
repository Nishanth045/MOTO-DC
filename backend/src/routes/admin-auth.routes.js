/**
 * admin-auth.routes.js — Dedicated admin authentication endpoints.
 *
 * Routes:
 *   POST /api/admin/auth/login        — step 1: validate email+password, send OTP
 *   POST /api/admin/auth/verify-otp   — step 2: verify OTP, issue JWT
 *   POST /api/admin/auth/resend-otp   — resend OTP (rate-limited separately)
 *   POST /api/admin/auth/logout       — revoke refresh token, clear session
 *   GET  /api/admin/auth/me           — verify JWT, return admin info
 *
 * Security:
 *   - Tight rate limits applied per-route in app.js
 *   - OTP never returned to frontend (only sent to email / logged to console in dev)
 *   - JWT verification on /me used by frontend protected-route guard
 */

import { Router } from 'express'
import { z } from 'zod'
import {
    loginAdminRequestOtp,
    verifyAdminOtp,
    resendAdminOtp,
    revokeRefreshToken,
} from '../services/auth.service.js'
import { requireAdmin } from '../middleware/auth.js'

const router = Router()

// ─── Validation schemas ───────────────────────────────────────────────────────

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address')

const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(200),
})

const verifySchema = z.object({
    email: emailSchema,
    otp: z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
})

const resendSchema = z.object({
    email: emailSchema,
})

const refreshSchema = z.object({
    refreshToken: z.string().min(20).optional(),
})

function badRequest(response, message) {
    return response.status(400).json({
        success: false,
        error: { code: 'INVALID_REQUEST', message },
    })
}

// ─── POST /api/admin/auth/login ───────────────────────────────────────────────
// Step 1 — validate admin email + password, generate and email OTP

router.post('/login', async (request, response) => {
    const parsed = loginSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(response, parsed.error.issues[0].message)

    try {
        const data = await loginAdminRequestOtp(parsed.data)
        // data = { expiresIn: 300, email: '...' } — no OTP in response
        response.json({
            success: true,
            message: 'OTP sent to admin email. Check your inbox.',
            data,
        })
    } catch (error) {
        response.status(error.statusCode || 401).json({
            success: false,
            error: { code: error.code || 'INVALID_ADMIN_CREDENTIALS', message: error.message },
        })
    }
})

// ─── POST /api/admin/auth/verify-otp ─────────────────────────────────────────
// Step 2 — verify OTP, issue JWT + refresh token

router.post('/verify-otp', async (request, response) => {
    const parsed = verifySchema.safeParse(request.body)
    if (!parsed.success) return badRequest(response, parsed.error.issues[0].message)

    try {
        const data = await verifyAdminOtp(parsed.data.email, parsed.data.otp)
        response.json({
            success: true,
            message: 'Admin authenticated successfully.',
            data, // { user, accessToken, refreshToken, expiresIn }
        })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'OTP_FAILED', message: error.message },
        })
    }
})

// ─── POST /api/admin/auth/resend-otp ─────────────────────────────────────────
// Resend OTP — subject to stricter rate limiting (see app.js)

router.post('/resend-otp', async (request, response) => {
    const parsed = resendSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(response, parsed.error.issues[0].message)

    try {
        const data = await resendAdminOtp(parsed.data.email)
        response.json({
            success: true,
            message: 'A new OTP has been sent to your admin email.',
            data,
        })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'RESEND_FAILED', message: error.message },
        })
    }
})

// ─── POST /api/admin/auth/logout ──────────────────────────────────────────────
// Revoke refresh token; no auth required (token itself is the credential)

router.post('/logout', async (request, response) => {
    const parsed = refreshSchema.safeParse(request.body)
    if (parsed.success && parsed.data.refreshToken) {
        await revokeRefreshToken(parsed.data.refreshToken).catch(() => {})
    }
    response.json({ success: true, message: 'Signed out successfully.' })
})

// ─── GET /api/admin/auth/me ───────────────────────────────────────────────────
// Verify JWT and return admin identity — used by the frontend protected-route guard

router.get('/me', requireAdmin, (request, response) => {
    response.json({
        success: true,
        data: {
            id: request.auth.userId,
            email: request.auth.email,
            role: request.auth.role,
        },
    })
})

export default router
