/**
 * auth.routes.js — Authentication, Password Recovery, and Session endpoints.
 */

import { Router } from 'express'
import { z } from 'zod'
import {
    getAuthenticatedProfile,
    getOtpCapabilities,
    login,
    loginAdminRequestOtp,
    normalizePhone,
    register,
    requestEmailOtp,
    requestOtp,
    requestPasswordReset,
    resetPasswordWithOtp,
    revokeAllRefreshTokens,
    revokeRefreshToken,
    rotateRefreshToken,
    verifyAdminOtp,
    verifyEmailOtp,
    verifyOtp,
} from '../services/auth.service.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

const phoneSchema = z.preprocess(
    (val) => normalizePhone(val),
    z.string().regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid phone number')
)
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address')
const otpRequestSchema = z.object({ phone: phoneSchema })
const otpVerifySchema = z.object({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/, 'OTP must be six digits') })
const emailOtpRequestSchema = z.object({ email: emailSchema })
const emailOtpVerifySchema = z.object({ email: emailSchema, code: z.string().regex(/^\d{6}$/, 'Verification code must be six digits') })
const refreshSchema = z.object({ refreshToken: z.string().min(20) })
const passwordSchema = z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer')
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number')

const registrationSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(80, 'Name must be 80 characters or fewer'),
    email: emailSchema,
    password: passwordSchema,
    code: z.string().regex(/^\d{6}$/, 'Verification code must be six digits').optional(),
})
const loginSchema = z.object({ email: emailSchema, password: passwordSchema })
const resetRequestSchema = z.object({ email: emailSchema })
const resetConfirmSchema = z.object({
    email: emailSchema,
    code: z.string().regex(/^\d{6}$/, 'Recovery code must be six digits'),
    newPassword: passwordSchema,
})
const adminLoginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
})
const adminVerifySchema = z.object({
    email: emailSchema,
    code: z.string().regex(/^\d{6}$/, 'Verification code must be six digits'),
})

function invalidRequest(response, message) {
    return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message } })
}

// ─── Admin Email + Password + OTP ─────────────────────────────────────────────

router.post('/admin/login', async (request, response) => {
    const parsed = adminLoginSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await loginAdminRequestOtp(parsed.data)
        response.json({ success: true, data, message: 'Admin verification code sent' })
    } catch (error) {
        response.status(error.statusCode || 401).json({
            success: false,
            error: { code: error.code || 'INVALID_ADMIN_CREDENTIALS', message: error.message },
        })
    }
})

router.post('/admin/verify', async (request, response) => {
    const parsed = adminVerifySchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await verifyAdminOtp(parsed.data.email, parsed.data.code)
        response.json({ success: true, data, message: 'Admin authenticated successfully' })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'OTP_FAILED', message: error.message },
        })
    }
})

// ─── Email / Password & Recovery ──────────────────────────────────────────────

router.post('/register', async (request, response) => {
    const parsed = registrationSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await register(parsed.data)
        if (data.verificationRequired) {
            return response.status(202).json({ success: true, data, message: 'Check your email for the verification code.' })
        }
        response.status(201).json({ success: true, data, message: 'Account created successfully' })
    } catch (error) {
        response.status(error.statusCode || 500).json({
            success: false,
            error: { code: error.code || 'AUTHENTICATION_FAILED', message: error.message },
        })
    }
})

router.post('/login', async (request, response) => {
    const parsed = loginSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await login(parsed.data)
        response.json({ success: true, data, message: 'Signed in successfully' })
    } catch (error) {
        response.status(error.statusCode || 500).json({
            success: false,
            error: { code: error.code || 'AUTHENTICATION_FAILED', message: error.message },
        })
    }
})

router.post('/forgot-password', async (request, response, next) => {
    const parsed = resetRequestSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await requestPasswordReset(parsed.data.email)
        response.json({ success: true, data, message: data.message })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({
                success: false,
                error: { code: error.code || 'OTP_DELIVERY_FAILED', message: error.message },
            })
        }
        next(error)
    }
})

router.post('/reset-password', async (request, response) => {
    const parsed = resetConfirmSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await resetPasswordWithOtp(parsed.data)
        response.json({ success: true, data, message: 'Password has been reset successfully. Please sign in.' })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'RESET_FAILED', message: error.message },
        })
    }
})

router.get('/me', requireAuth, async (request, response, next) => {
    try {
        const profile = await getAuthenticatedProfile(request.auth.userId)
        if (profile) profile.role = request.auth.role
        if (!profile) {
            return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'User not found' } })
        }
        response.json({ success: true, data: profile })
    } catch (error) {
        next(error)
    }
})

// ─── Phone & Email OTP ────────────────────────────────────────────────────────

router.get('/otp/capabilities', (_request, response) => {
    response.json({ success: true, data: getOtpCapabilities() })
})

router.post('/otp/request', async (request, response, next) => {
    const parsed = otpRequestSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await requestOtp(parsed.data.phone)
        response.json({ success: true, data, message: 'OTP sent' })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({
                success: false,
                error: { code: error.code || 'OTP_DELIVERY_FAILED', message: error.message },
            })
        }
        next(error)
    }
})

router.post('/otp/verify', async (request, response) => {
    const parsed = otpVerifySchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await verifyOtp(parsed.data.phone, parsed.data.code)
        response.json({ success: true, data, message: 'Signed in successfully' })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'OTP_FAILED', message: error.message },
        })
    }
})

router.post('/email-otp/request', async (request, response, next) => {
    const parsed = emailOtpRequestSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await requestEmailOtp(parsed.data.email)
        response.json({ success: true, data, message: 'Verification email sent' })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({
                success: false,
                error: { code: error.code || 'OTP_DELIVERY_FAILED', message: error.message },
            })
        }
        next(error)
    }
})

router.post('/email-otp/verify', async (request, response) => {
    const parsed = emailOtpVerifySchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, parsed.error.issues[0].message)
    try {
        const data = await verifyEmailOtp(parsed.data.email, parsed.data.code)
        response.json({ success: true, data, message: 'Email verified successfully' })
    } catch (error) {
        response.status(error.statusCode || 400).json({
            success: false,
            error: { code: error.code || 'OTP_FAILED', message: error.message },
        })
    }
})

// ─── Token Rotation & Logout ──────────────────────────────────────────────────

router.post('/refresh', async (request, response, next) => {
    const parsed = refreshSchema.safeParse(request.body)
    if (!parsed.success) return invalidRequest(response, 'Refresh token is required')
    try {
        const data = await rotateRefreshToken(parsed.data.refreshToken)
        response.json({ success: true, data })
    } catch (error) {
        if (error.statusCode !== 401) return next(error)
        response.status(401).json({
            success: false,
            error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid or expired' },
        })
    }
})

router.post('/logout', async (request, response) => {
    const parsed = refreshSchema.safeParse(request.body)
    if (parsed.success) await revokeRefreshToken(parsed.data.refreshToken)
    response.json({ success: true, message: 'Signed out successfully' })
})

router.post('/logout-all', requireAuth, async (request, response) => {
    await revokeAllRefreshTokens(request.auth.userId)
    response.json({ success: true, message: 'All sessions signed out successfully' })
})

export default router
