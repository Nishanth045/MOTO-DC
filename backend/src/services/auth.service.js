/**
 * auth.service.js — Authentication business logic.
 *
 * Strategy:
 *   - When Prisma is available (USE_DATABASE=true), OTP challenges and
 *     refresh tokens are persisted to PostgreSQL so they survive server
 *     restarts and work correctly across multiple server instances.
 *   - When Prisma is not available (local dev / tests), the in-memory
 *     Maps in store.js are used as a fallback — no behaviour change for
 *     the existing test suite.
 */

import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/environment.js'
import { emailOtpChallenges, otpChallenges, refreshTokens, users } from '../data/store.js'
import { getPrisma } from '../data/prisma.js'
import { sendAdminOtpEmail } from './email.service.js'

const OTP_TTL_MS     = (env.OTP_EXPIRE_MINUTES || 5) * 60 * 1000
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

// ─── crypto helpers ───────────────────────────────────────────────────────────

function hash(value) {
    return crypto.createHash('sha256').update(value).digest('hex')
}

function passwordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
    return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`
}

function verifyPassword(password, storedHash) {
    const [salt, digest] = String(storedHash || '').split(':')
    if (!salt || !digest) return false
    const expected = Buffer.from(digest, 'hex')
    const actual = crypto.scryptSync(password, salt, 64)
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}

function withRole(user) {
    return {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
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
        // Persist refresh token to DB — survives restarts, shared across instances.
        await prisma.refreshToken.create({
            data: { tokenHash, userId: user.id, expiresAt },
        })
    } else {
        // Fallback: in-memory (dev / tests)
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
        // Fallback: in-memory
        const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
        store.set(identity, { codeHash, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 })
    }
}

async function consumeOtpChallenge(identity, code) {
    const prisma = await getPrisma()
    if (prisma) {
        const challenge = await prisma.otpChallenge.findUnique({ where: { identity } })
        if (!challenge || challenge.expiresAt < new Date()) {
            const err = new Error('OTP has expired or was not requested')
            err.statusCode = 400
            err.code = 'OTP_EXPIRED'
            throw err
        }
        // Increment attempts first (prevents race conditions)
        const updated = await prisma.otpChallenge.update({
            where: { identity },
            data: { attempts: { increment: 1 } },
        })
        if (updated.attempts > 5 || hash(code) !== challenge.codeHash) {
            const err = new Error('The OTP is invalid')
            err.statusCode = 400
            err.code = 'INVALID_OTP'
            throw err
        }
        // Delete challenge — single-use
        await prisma.otpChallenge.delete({ where: { identity } })
        return true
    }

    // Fallback: in-memory
    const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
    const challenge = store.get(identity)
    if (!challenge || challenge.expiresAt < Date.now()) {
        const err = new Error('OTP has expired or was not requested')
        err.statusCode = 400
        err.code = 'OTP_EXPIRED'
        throw err
    }
    challenge.attempts += 1
    if (challenge.attempts > 5 || hash(code) !== challenge.codeHash) {
        const err = new Error('The OTP is invalid')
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
                data: { [field]: value, role: 'CUSTOMER' },
            })
        }
        return user
    }
    // Fallback: in-memory
    const key = field === 'email' ? `email:${value}` : value
    let user = users.get(key)
    if (!user) {
        user = { id: `user_${crypto.randomUUID()}`, [field]: value, createdAt: new Date().toISOString() }
        users.set(key, user)
    }
    return user
}

// ─── public API ───────────────────────────────────────────────────────────────

export async function requestOtp(phone) {
    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(phone, code)
    return { expiresIn: OTP_TTL_MS / 1000, debugCode: env.NODE_ENV === 'production' ? undefined : code }
}

export async function requestEmailOtp(email) {
    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(email, code)
    return { expiresIn: OTP_TTL_MS / 1000, debugCode: env.NODE_ENV === 'production' ? undefined : code }
}

export async function verifyOtp(phone, code) {
    await consumeOtpChallenge(phone, code)
    const user = await findOrCreateUserByIdentity('phone', phone)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function verifyEmailOtp(email, code) {
    await consumeOtpChallenge(email, code)
    const user = await findOrCreateUserByIdentity('email', email)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function register({ email, password, name }) {
    const normalizedEmail = email.trim().toLowerCase()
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
        passwordHash: passwordHash(password),
        role: 'CUSTOMER',
        createdAt: new Date().toISOString(),
    }
    users.set(key, user)
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function login({ email, password }) {
    const user = users.get(`email:${email}`)
    if (!user || !verifyPassword(password, user.passwordHash)) {
        const error = new Error('Email or password is incorrect')
        error.statusCode = 401
        error.code = 'INVALID_CREDENTIALS'
        throw error
    }
    return { user: withRole(user), ...await issueTokens(user) }
}

export async function loginAdminRequestOtp({ email, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const expectedEmail = env.ADMIN_EMAIL.trim().toLowerCase()

    if (normalizedEmail !== expectedEmail || password !== env.ADMIN_PASSWORD) {
        // Constant-time-like delay to resist timing attacks
        await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 200))
        const error = new Error('Invalid admin email or password')
        error.statusCode = 401
        error.code = 'INVALID_ADMIN_CREDENTIALS'
        throw error
    }

    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(`admin:${normalizedEmail}`, code)

    // Send OTP via email — NEVER return the code to the frontend
    const expiryMinutes = env.OTP_EXPIRE_MINUTES || 5
    await sendAdminOtpEmail(normalizedEmail, code, expiryMinutes)

    // Do NOT include the OTP in the response — not even in development
    return { expiresIn: expiryMinutes * 60, email: normalizedEmail }
}

/**
 * Resend admin OTP — re-generates and re-sends without requiring the password again.
 * Caller must have passed credential step already (email is trusted from session).
 */
export async function resendAdminOtp(email) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const expectedEmail = env.ADMIN_EMAIL.trim().toLowerCase()

    if (normalizedEmail !== expectedEmail) {
        const error = new Error('Invalid admin email')
        error.statusCode = 400
        error.code = 'INVALID_ADMIN_EMAIL'
        throw error
    }

    const code = crypto.randomInt(100000, 1000000).toString()
    await upsertOtpChallenge(`admin:${normalizedEmail}`, code)

    const expiryMinutes = env.OTP_EXPIRE_MINUTES || 5
    await sendAdminOtpEmail(normalizedEmail, code, expiryMinutes)

    return { expiresIn: expiryMinutes * 60, email: normalizedEmail }
}

export async function verifyAdminOtp(email, code) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const expectedEmail = env.ADMIN_EMAIL.trim().toLowerCase()

    if (normalizedEmail !== expectedEmail) {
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
                data: { email: normalizedEmail, role: 'ADMIN', name: 'Store Administrator' },
            })
        } else if (user.role !== 'ADMIN') {
            user = await prisma.user.update({
                where: { id: user.id },
                data: { role: 'ADMIN' },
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
                createdAt: new Date().toISOString(),
            }
            users.set(key, user)
        } else {
            user.role = 'ADMIN'
        }
    }

    return { user: withRole(user), ...await issueTokens(user) }
}

export async function rotateRefreshToken(token) {
    const tokenHash = hash(token)
    const prisma = await getPrisma()

    if (prisma) {
        const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } })
        if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
            const err = new Error('Refresh token is invalid or expired')
            err.statusCode = 401
            err.code = 'INVALID_REFRESH_TOKEN'
            throw err
        }
        // Revoke old token atomically
        await prisma.refreshToken.update({ where: { tokenHash }, data: { revokedAt: new Date() } })
        return { user: withRole(stored.user), ...await issueTokens(stored.user) }
    }

    // Fallback: in-memory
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
    // Fallback: in-memory
    let revoked = 0
    for (const stored of refreshTokens.values()) {
        if (stored.userId === userId && !stored.revokedAt) {
            stored.revokedAt = Date.now()
            revoked += 1
        }
    }
    return revoked
}

/**
 * Housekeeping — delete expired OTP challenges and revoked refresh tokens.
 * Call this periodically (e.g., every hour via a cron job or setInterval).
 */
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
