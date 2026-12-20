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
    isEmailConfigured,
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
    const adminSession = ['ADMIN', 'SUPER_ADMIN'].includes(sessionUser.role)
    const refreshToken = (adminSession ? 'admin.' : '') + crypto.randomBytes(48).toString('base64url')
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

function otpDigest(identity, code, context = '') {
    return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET)
        .update(JSON.stringify([identity, code, context])).digest('hex')
}

async function upsertOtpChallenge(identity, code, context) {
    const codeHash = otpDigest(identity, code, context)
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
        emailConfigured: isEmailConfigured(),
        sms: isSmsOtpConfigured(),
    }
}

function authError(code, message, statusCode = 400) {
    return Object.assign(new Error(message), { code, statusCode })
}

async function consumeOtpChallenge(identity, code, context) {
    const digest = otpDigest(identity, String(code).trim(), context)
    const expired = () => authError('OTP_EXPIRED', 'Verification code has expired or was already used. Please request a new code.')
    const prisma = await getPrisma()
    const store = identity.includes('@') ? emailOtpChallenges : otpChallenges
    const challenge = prisma ? await prisma.otpChallenge.findUnique({ where: { identity } }) : store.get(identity)
    if (!challenge || Number(challenge.expiresAt) <= Date.now() || challenge.attempts >= 5) throw expired()
    const matches = safeTimingEqualString(digest, challenge.codeHash)
    if (prisma) {
        // Conditional writes ensure that only one verifier can consume the code,
        // and that a stale attempt cannot consume a replacement challenge.
        const where = {
            identity, codeHash: challenge.codeHash, expiresAt: { gt: new Date() }, attempts: { lt: 5 },
        }
        const result = matches
            ? await prisma.otpChallenge.deleteMany({ where })
            : await prisma.otpChallenge.updateMany({ where, data: { attempts: { increment: 1 } } })
        if (!result.count) throw expired()
    } else if (matches) {
        store.delete(identity)
    } else {
        store.set(identity, { ...challenge, attempts: challenge.attempts + 1 })
    }
    if (matches) return true
    if (challenge.attempts >= 4) throw expired()
    throw authError('INVALID_OTP', 'Incorrect verification code. Please check your code and try again.')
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

// Storefront sign-in never confers staff access, including after an account
// is promoted. Only the dedicated password + admin OTP flow issues staff tokens.
async function customerSession(user) {
    if (user.status === 'SUSPENDED') throw authError('ACCOUNT_SUSPENDED', 'Account suspended. Contact support.', 403)
    const customer = { ...withRole(user), role: 'CUSTOMER' }
    return { user: customer, ...await issueTokens(customer) }
}

export async function verifyOtp(phone, code) {
    const normalizedPhone = normalizePhone(phone)
    await consumeOtpChallenge(normalizedPhone, code)
    const user = await findOrCreateUserByIdentity('phone', normalizedPhone)
    return customerSession(user)
}

export async function verifyEmailOtp(email, code) {
    const normalizedEmail = String(email).trim().toLowerCase()
    await consumeOtpChallenge(normalizedEmail, code)
    const user = await findOrCreateUserByIdentity('email', normalizedEmail)
    return customerSession(user)
}

export async function register({ email, password, name, code }) {
    const normalized = email.trim().toLowerCase()
    const key = `email:${normalized}`
    const prisma = await getPrisma()
    const exists = prisma ? await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } }) : users.has(key)
    const duplicate = () => authError('ACCOUNT_EXISTS', 'An account with this email already exists', 409)
    if (exists) throw duplicate()

    // Bind the challenge to this exact registration. No pending password or
    // incomplete account is stored, and sign-in/reset codes are separate.
    const identity = `signup:${normalized}`
    const context = JSON.stringify([name.trim(), password])
    if (!code) {
        const otp = crypto.randomInt(100000, 1000000).toString()
        await upsertOtpChallenge(identity, otp, context)
        try {
            await sendCustomerOtpEmail(normalized, otp, env.OTP_EXPIRE_MINUTES, 'SIGN_UP')
        } catch (error) {
            await deleteOtpChallenge(identity)
            throw error
        }
        return { verificationRequired: true, email: normalized, expiresIn: OTP_TTL_MS / 1000 }
    }
    await consumeOtpChallenge(identity, code, context)
    const data = {
        email: normalized, name: name.trim(), passwordHash: hashPassword(password),
        role: 'CUSTOMER', status: 'ACTIVE', lastLoginAt: new Date(),
    }
    if (prisma) {
        try {
            return customerSession(await prisma.user.create({ data }))
        } catch (error) {
            if (error.code === 'P2002') throw duplicate()
            throw error
        }
    }
    if (users.has(key)) throw duplicate()
    const user = { id: `user_${crypto.randomUUID()}`, createdAt: new Date().toISOString(), ...data }
    users.set(key, user)
    return customerSession(user)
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
        return customerSession(updated)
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
    return customerSession(user)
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

    const identity = `admin:${normalizedEmail}`
    const prisma = await getPrisma()
    const pending = prisma ? await prisma.otpChallenge.findUnique({ where: { identity } }) : emailOtpChallenges.get(identity)
    if (!pending || Number(pending.expiresAt) <= Date.now() || pending.attempts >= 5) {
        throw authError('ADMIN_LOGIN_REQUIRED', 'Please sign in with your admin password again.', 401)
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

async function renewedSession(user, token) {
    if (!token.startsWith('admin.')) return customerSession(user)
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role) || user.email !== env.ADMIN_EMAIL?.trim().toLowerCase()) {
        throw authError('INVALID_REFRESH_TOKEN', 'Please sign in again.', 401)
    }
    return { user: withRole(user), ...await issueTokens(user) }
}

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
        const claimed = await prisma.refreshToken.updateMany({
            where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() },
        })
        if (!claimed.count) throw authError('INVALID_REFRESH_TOKEN', 'Please sign in again.', 401)
        return renewedSession(stored.user, token)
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
    return renewedSession(user, token)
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
