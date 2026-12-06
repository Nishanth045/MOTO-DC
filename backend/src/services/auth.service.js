/**
 * auth.service.js — Authentication & Recovery business logic.
 *
 * Uses PostgreSQL via Prisma when USE_DATABASE=true.
 * Falls back cleanly to in-memory Maps ONLY in test mode or USE_DATABASE=false.
 */

import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env, isTestEnvironment } from '../config/environment.js'
import { emailOtpChallenges, otpChallenges, refreshTokens, users } from '../data/store.js'
import { getPrisma } from '../data/prisma.js'
import {
    isSmtpConfigured,
    isTestOtpDeliveryFailing,
    sendAdminOtpEmail,
    sendCustomerOtpEmail,
    setCapturedTestOtp,
} from './email.service.js'
import { recordAuditLog } from './auditService.js'

const OTP_TTL_MS = (env.OTP_EXPIRE_MINUTES || 5) * 60 * 1000
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000

function hash(value) {
    return crypto.createHash('sha256').update(value).digest('hex')
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`
}

export function verifyPassword(password, storedHash) {
    const [salt, digest] = String(storedHash || '').split(':')
    if (!salt || !digest) return false
    try {
        const expected = Buffer.from(digest, 'hex')
        const actual = crypto.scryptSync(password, salt, 64)
        return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
    } catch {
        return false
    }
}

function safeTimingEqualString(a, b) {
    const bufA = Buffer.from(String(a || ''))
    const bufB = Buffer.from(String(b || ''))
    if (bufA.length !== bufB.length) return false
    return crypto.timingSafeEqual(bufA, bufB)
}

function withRole(user) {
    return {
        id: user.id,
        email: user.email || null,
        phone: user.phone || null,
        name: user.name || null,
        status: user.status || 'ACTIVE',
        createdAt: user.createdAt,
        role: user.role || 'CUSTOMER',
    }
}

// ─── token issuance ───────────────────────────────────────────────────────────

async function issueTokens(user) {
    const sessionUser = withRole(user)
    const accessToken = jwt.sign(
        { sub: sessionUser.id, phone: sessionUser.phone, email: sessionUser.email, role: sessionUser.role },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '15m' }
    )
    const refreshToken = crypto.randomBytes(48).toString('base64url')
    const tokenHash = hash(refreshToken)
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS)

    const prisma = await getPrisma()
    if (prisma) {
        await prisma.refreshToken.create({
            data: { tokenHash, userId: user.id, expiresAt },
        })
    } else {
        refreshTokens.set(tokenHash, {
            userId: user.id,
            createdAt: Date.now(),
            expiresAt: Date.now() + REFRESH_TTL_MS,
            revokedAt: null,
        })
    }

    return { accessToken, refreshToken, expiresIn: 900 }
}

// ─── OTP helpers ──────────────────────────────────────────────────────────────

async function upsertOtpChallenge(identity, code) {
    const codeHash = hash(code)
    const expiresAt = new Date(Date.now() + OTP_TTL_MS)
    const prisma = await getPrisma()
    if (prisma) {
        await prisma.otpChallenge.upsert({
            where: { identity },
            create: { identity, codeHash, expiresAt, attempts: 0 },
            update: { codeHash, expiresAt, attempts: 0 },
        })
    } else {
        const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
        store.set(identity, { codeHash, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 })
    }
}

async function deleteOtpChallenge(identity) {
    const prisma = await getPrisma()
    if (prisma) {
        await prisma.otpChallenge.deleteMany({ where: { identity } }).catch(() => {})
    }
    emailOtpChallenges.delete(identity)
    otpChallenges.delete(identity)
}

export async function expireOtpChallengeForTest(identity) {
    if (!isTestEnvironment) return
    const prisma = await getPrisma()
    if (prisma) {
        await prisma.otpChallenge.updateMany({
            where: { identity },
            data: { expiresAt: new Date(Date.now() - 10_000) },
        })
    }
    const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
    const ch = store.get(identity)
    if (ch) {
        ch.expiresAt = Date.now() - 10_000
    }
}

export function normalizePhone(phone) {
    return String(phone || '').trim().replace(/[\s()-]/g, '')
}

export function isSmsOtpConfigured() {
    return false
}

export function getOtpCapabilities() {
    return {
        email: true,
        emailConfigured: isSmtpConfigured(),
        sms: isSmsOtpConfigured(),
    }
}

async function consumeOtpChallenge(identity, code) {
    const cleanCode = String(code || '').trim()
    const prisma = await getPrisma()
    if (prisma) {
        const challenge = await prisma.otpChallenge.findUnique({ where: { identity } })
        if (!challenge || challenge.expiresAt < new Date()) {
            if (challenge) {
                await prisma.otpChallenge.delete({ where: { identity } }).catch(() => {})
            }
            const err = new Error('Verification code has expired or was already used. Please request a new code.')
            err.statusCode = 400
            err.code = 'OTP_EXPIRED'
            throw err
        }
        if (challenge.attempts >= 5) {
            await prisma.otpChallenge.delete({ where: { identity } }).catch(() => {})
            const err = new Error('Too many incorrect attempts. Please request a new verification code.')
            err.statusCode = 400
            err.code = 'OTP_EXPIRED'
            throw err
        }
        const updated = await prisma.otpChallenge.update({
            where: { identity },
            data: { attempts: { increment: 1 } },
        })
        if (!safeTimingEqualString(hash(cleanCode), challenge.codeHash)) {
            if (updated.attempts >= 5) {
                await prisma.otpChallenge.delete({ where: { identity } }).catch(() => {})
                const err = new Error('Too many incorrect attempts. Please request a new verification code.')
                err.statusCode = 400
                err.code = 'OTP_EXPIRED'
                throw err
            }
            const err = new Error('Incorrect verification code. Please check your code and try again.')
            err.statusCode = 400
            err.code = 'INVALID_OTP'
            throw err
        }
        await prisma.otpChallenge.delete({ where: { identity } })
        return true
    }

    const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
    const challenge = store.get(identity)
    if (!challenge || challenge.expiresAt < Date.now()) {
        if (challenge) store.delete(identity)
        const err = new Error('Verification code has expired or was already used. Please request a new code.')
        err.statusCode = 400
        err.code = 'OTP_EXPIRED'
        throw err
    }
    if (challenge.attempts >= 5) {
        store.delete(identity)
        const err = new Error('Too many incorrect attempts. Please request a new verification code.')
        err.statusCode = 400
        err.code = 'OTP_EXPIRED'
        throw err
    }
    challenge.attempts += 1
    if (!safeTimingEqualString(hash(cleanCode), challenge.codeHash)) {
        if (challenge.attempts >= 5) {
            store.delete(identity)
            const err = new Error('Too many incorrect attempts. Please request a new verification code.')
            err.statusCode = 400
            err.code = 'OTP_EXPIRED'
            throw err
        }
        const err = new Error('Incorrect verification code. Please check your code and try again.')
        err.statusCode = 400
        err.code = 'INVALID_OTP'
        throw err
    }
    store.delete(identity)
    return true
}

// ─── user resolution ──────────────────────────────────────────────────────────

async function findOrCreateUserByIdentity(field, value) {
    const prisma = await getPrisma()
    if (prisma) {
        let user = await prisma.user.findFirst({ where: { [field]: value } })
        if (!user) {
            user = await prisma.user.create({
                data: {
                    [field]: value,
                    role: 'CUSTOMER',
                    status: 'ACTIVE',
                    lastLoginAt: new Date(),
                    identities: field === 'phone'
                        ? { create: { provider: 'PHONE', providerAccountId: value } }
                        : undefined,
                },
            })
        } else {
            if (user.status === 'SUSPENDED') {
                const err = new Error('Your account has been suspended. Please contact support.')
                err.statusCode = 403
                err.code = 'ACCOUNT_SUSPENDED'
                throw err
            }
            user = await prisma.user.update({
                where: { id: user.id },
                data: { lastLoginAt: new Date() },
            })
        }
        return user
    }

    const key = field === 'email' ? `email:${value}` : value
    let user = users.get(key)
    if (!user) {
        user = { id: `user_${crypto.randomUUID()}`, [field]: value, role: 'CUSTOMER', status: 'ACTIVE', createdAt: new Date().toISOString() }
        users.set(key, user)
    }
    return user
}

// ─── Customer Auth API ────────────────────────────────────────────────────────

export async function requestOtp(phone) {
    const normalizedPhone = normalizePhone(phone)
    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(normalizedPhone, code)

    if (isTestEnvironment) {
        if (isTestOtpDeliveryFailing()) {
            await deleteOtpChallenge(normalizedPhone)
            const err = new Error('Simulated SMS OTP delivery failure')
            err.statusCode = 503
            err.code = 'OTP_DELIVERY_FAILED'
            throw err
        }
        setCapturedTestOtp(normalizedPhone, code, {
            to: normalizedPhone,
            channel: 'sms',
            subject: 'Moto DC SMS Verification Code',
            text: `Your Moto DC OTP is ${code}`,
            purpose: 'PHONE_SIGN_IN',
        })
        return { expiresIn: OTP_TTL_MS / 1000 }
    }

    await deleteOtpChallenge(normalizedPhone)
    const err = new Error('SMS OTP delivery is not configured yet. Please sign in with Email OTP or Email & Password.')
    err.statusCode = 503
    err.code = 'SMS_DELIVERY_UNAVAILABLE'
    throw err
}

export async function requestEmailOtp(email) {
    const normalizedEmail = String(email).trim().toLowerCase()
    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(normalizedEmail, code)
    try {
        await sendCustomerOtpEmail(normalizedEmail, code, env.OTP_EXPIRE_MINUTES || 5, 'SIGN_IN')
    } catch (error) {
        await deleteOtpChallenge(normalizedEmail)
        throw error
    }
    return { expiresIn: OTP_TTL_MS / 1000, email: normalizedEmail }
}

export async function verifyOtp(phone, code) {
    const normalizedPhone = normalizePhone(phone)
    await consumeOtpChallenge(normalizedPhone, code)
    const user = await findOrCreateUserByIdentity('phone', normalizedPhone)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function verifyEmailOtp(email, code) {
    const normalizedEmail = String(email).trim().toLowerCase()
    await consumeOtpChallenge(normalizedEmail, code)
    const user = await findOrCreateUserByIdentity('email', normalizedEmail)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function register({ email, password, name }) {
    const normalizedEmail = email.trim().toLowerCase()
    const prisma = await getPrisma()

    if (prisma) {
        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } })
        if (existing) {
            const error = new Error('An account with this email already exists')
            error.statusCode = 409
            error.code = 'ACCOUNT_EXISTS'
            throw error
        }
        const user = await prisma.user.create({
            data: {
                email: normalizedEmail,
                name: name.trim(),
                passwordHash: hashPassword(password),
                role: 'CUSTOMER',
                status: 'ACTIVE',
                lastLoginAt: new Date(),
            },
        })
        return { user: withRole(user), ...await issueTokens(user) }
    }

    const key = `email:${normalizedEmail}`
    if (users.has(key)) {
        const error = new Error('An account with this email already exists')
        error.statusCode = 409
        error.code = 'ACCOUNT_EXISTS'
        throw error
    }
    const user = {
        id: `user_${crypto.randomUUID()}`,
        email: normalizedEmail,
        name: name.trim(),
        passwordHash: hashPassword(password),
        role: 'CUSTOMER',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
    }
    users.set(key, user)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function login({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase()
    const prisma = await getPrisma()

    if (prisma) {
        const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
        if (!user || !verifyPassword(password, user.passwordHash)) {
            const error = new Error('Email or password is incorrect')
            error.statusCode = 401
            error.code = 'INVALID_CREDENTIALS'
            throw error
        }
        if (user.status === 'SUSPENDED') {
            const error = new Error('Account suspended. Contact support.')
            error.statusCode = 403
            error.code = 'ACCOUNT_SUSPENDED'
            throw error
        }
        const updated = await prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
        })
        return { user: withRole(updated), ...await issueTokens(updated) }
    }

    const user = users.get(`email:${normalizedEmail}`)
    if (!user || !verifyPassword(password, user.passwordHash)) {
        const error = new Error('Email or password is incorrect')
        error.statusCode = 401
        error.code = 'INVALID_CREDENTIALS'
        throw error
    }
    if (user.status === 'SUSPENDED') {
        const error = new Error('Account suspended. Contact support.')
        error.statusCode = 403
        error.code = 'ACCOUNT_SUSPENDED'
        throw error
    }
    return { user: withRole(user), ...await issueTokens(user) }
}

// ─── Password Recovery ────────────────────────────────────────────────────────

export async function requestPasswordReset(email) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const prisma = await getPrisma()

    let exists = false
    if (prisma) {
        const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
        exists = Boolean(user && user.status !== 'SUSPENDED')
    } else {
        const user = users.get(`email:${normalizedEmail}`)
        exists = Boolean(user && user.status !== 'SUSPENDED')
    }

    if (exists) {
        const resetCode = crypto.randomInt(100000, 1000000).toString()
        await upsertOtpChallenge(`reset:${normalizedEmail}`, resetCode)
        try {
            await sendCustomerOtpEmail(normalizedEmail, resetCode, env.OTP_EXPIRE_MINUTES || 5, 'PASSWORD_RESET')
        } catch (error) {
            await deleteOtpChallenge(`reset:${normalizedEmail}`)
            throw error
        }
    }

    return {
        expiresIn: OTP_TTL_MS / 1000,
        message: 'If an account matches this email, a verification code has been sent.',
    }
}

export async function resetPasswordWithOtp({ email, code, newPassword }) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    await consumeOtpChallenge(`reset:${normalizedEmail}`, code)

    const prisma = await getPrisma()
    const newHash = hashPassword(newPassword)

    if (prisma) {
        const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
        if (!user) {
            const error = new Error('Account not found')
            error.statusCode = 404
            error.code = 'ACCOUNT_NOT_FOUND'
            throw error
        }
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: newHash },
        })
        await revokeAllRefreshTokens(user.id)
        return { reset: true }
    }

    const user = users.get(`email:${normalizedEmail}`)
    if (!user) {
        const error = new Error('Account not found')
        error.statusCode = 404
        error.code = 'ACCOUNT_NOT_FOUND'
        throw error
    }
    user.passwordHash = newHash
    await revokeAllRefreshTokens(user.id)
    return { reset: true }
}

export async function getAuthenticatedProfile(userId) {
    const prisma = await getPrisma()
    if (prisma) {
        const user = await prisma.user.findUnique({ where: { id: userId } })
        if (!user) return null
        return withRole(user)
    }
    const found = [...users.values()].find((u) => u.id === userId)
    return found ? withRole(found) : null
}

// ─── Admin Email + Password + OTP ─────────────────────────────────────────────

function verifyAdminCredential(emailInput, passwordInput) {
    const normalizedEmail = String(emailInput || '').trim().toLowerCase()
    const expectedEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase()

    if (!expectedEmail || (!env.ADMIN_PASSWORD_HASH && !env.ADMIN_PASSWORD)) {
        const err = new Error('Admin authentication is not configured on the server')
        err.statusCode = 503
        err.code = 'ADMIN_AUTH_NOT_CONFIGURED'
        throw err
    }

    if (!safeTimingEqualString(normalizedEmail, expectedEmail)) {
        return false
    }

    if (env.ADMIN_PASSWORD_HASH) {
        return verifyPassword(passwordInput, env.ADMIN_PASSWORD_HASH)
    }

    // Plaintext ADMIN_PASSWORD allowed only when no hash configured (test suite / explicit legacy local)
    return env.NODE_ENV !== 'production' && safeTimingEqualString(passwordInput, env.ADMIN_PASSWORD)
}

export async function loginAdminRequestOtp({ email, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const isValid = verifyAdminCredential(normalizedEmail, password)

    if (!isValid) {
        await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 200))
        await recordAuditLog({
            actorEmail: normalizedEmail,
            action: 'ADMIN_LOGIN_FAILED',
            resource: 'AdminAuth',
        })
        const error = new Error('Invalid admin email or password')
        error.statusCode = 401
        error.code = 'INVALID_ADMIN_CREDENTIALS'
        throw error
    }

    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(`admin:${normalizedEmail}`, code)

    const expiryMinutes = env.OTP_EXPIRE_MINUTES || 5
    try {
        await sendAdminOtpEmail(normalizedEmail, code, expiryMinutes)
    } catch (error) {
        await deleteOtpChallenge(`admin:${normalizedEmail}`)
        throw error
    }

    return {
        expiresIn: expiryMinutes * 60,
        email: normalizedEmail,
    }
}

export async function resendAdminOtp(email) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const expectedEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase()

    if (!expectedEmail || !safeTimingEqualString(normalizedEmail, expectedEmail)) {
        const error = new Error('Invalid admin email')
        error.statusCode = 400
        error.code = 'INVALID_ADMIN_EMAIL'
        throw error
    }

    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(`admin:${normalizedEmail}`, code)

    const expiryMinutes = env.OTP_EXPIRE_MINUTES || 5
    try {
        await sendAdminOtpEmail(normalizedEmail, code, expiryMinutes)
    } catch (error) {
        await deleteOtpChallenge(`admin:${normalizedEmail}`)
        throw error
    }

    return { expiresIn: expiryMinutes * 60, email: normalizedEmail }
}

export async function verifyAdminOtp(email, code) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const expectedEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase()

    if (!expectedEmail || !safeTimingEqualString(normalizedEmail, expectedEmail)) {
        const error = new Error('Invalid admin email')
        error.statusCode = 400
        error.code = 'INVALID_ADMIN_EMAIL'
        throw error
    }

    await consumeOtpChallenge(`admin:${normalizedEmail}`, code)

    const prisma = await getPrisma()
    let user
    if (prisma) {
        user = await prisma.user.findFirst({ where: { email: normalizedEmail } })
        if (!user) {
            user = await prisma.user.create({
                data: {
                    email: normalizedEmail,
                    role: 'ADMIN',
                    status: 'ACTIVE',
                    name: 'Store Administrator',
                    lastLoginAt: new Date(),
                },
            })
        } else {
            user = await prisma.user.update({
                where: { id: user.id },
                data: {
                    role: user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN',
                    lastLoginAt: new Date(),
                },
            })
        }
    } else {
        const key = `email:${normalizedEmail}`
        user = users.get(key)
        if (!user) {
            user = {
                id: `admin_${crypto.randomUUID()}`,
                email: normalizedEmail,
                name: 'Store Administrator',
                role: 'ADMIN',
                status: 'ACTIVE',
                createdAt: new Date().toISOString(),
            }
            users.set(key, user)
        } else {
            user.role = user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN'
        }
    }

    await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ADMIN_LOGIN_SUCCESS',
        resource: 'AdminAuth',
        resourceId: user.id,
    })

    return { user: withRole(user), ...await issueTokens(user) }
}

// ─── Refresh / Logout / Purge ─────────────────────────────────────────────────

export async function rotateRefreshToken(token) {
    const tokenHash = hash(token)
    const prisma = await getPrisma()

    if (prisma) {
        const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } })
        if (!stored || stored.revokedAt || stored.expiresAt <= new Date() || stored.user?.status === 'SUSPENDED') {
            const err = new Error('Refresh token is invalid or expired')
            err.statusCode = 401
            err.code = 'INVALID_REFRESH_TOKEN'
            throw err
        }
        await prisma.refreshToken.update({ where: { tokenHash }, data: { revokedAt: new Date() } })
        return { user: withRole(stored.user), ...await issueTokens(stored.user) }
    }

    const stored = refreshTokens.get(tokenHash)
    if (!stored || stored.revokedAt || stored.expiresAt <= Date.now()) {
        const err = new Error('Refresh token is invalid or expired')
        err.statusCode = 401
        err.code = 'INVALID_REFRESH_TOKEN'
        throw err
    }
    stored.revokedAt = Date.now()
    const user = [...users.values()].find((u) => u.id === stored.userId)
    if (!user) {
        const err = new Error('Refresh token is invalid or expired')
        err.statusCode = 401
        err.code = 'INVALID_REFRESH_TOKEN'
        throw err
    }
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function revokeRefreshToken(token) {
    if (!token) return
    const tokenHash = hash(token)
    const prisma = await getPrisma()
    if (prisma) {
        await prisma.refreshToken.updateMany({
            where: { tokenHash, revokedAt: null },
            data: { revokedAt: new Date() },
        })
        return
    }
    const stored = refreshTokens.get(tokenHash)
    if (stored) stored.revokedAt = stored.revokedAt || Date.now()
}

export async function revokeAllRefreshTokens(userId) {
    const prisma = await getPrisma()
    if (prisma) {
        const result = await prisma.refreshToken.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
        })
        return result.count
    }
    let revoked = 0
    for (const stored of refreshTokens.values()) {
        if (stored.userId === userId && !stored.revokedAt) {
            stored.revokedAt = Date.now()
            revoked += 1
        }
    }
    return revoked
}

export async function purgeExpiredTokens() {
    const prisma = await getPrisma()
    if (!prisma) return
    const now = new Date()
    const [otps, tokens] = await Promise.all([
        prisma.otpChallenge.deleteMany({ where: { expiresAt: { lt: now } } }),
        prisma.refreshToken.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }] } }),
    ])
    return { expiredOtps: otps.count, expiredTokens: tokens.count }
}
