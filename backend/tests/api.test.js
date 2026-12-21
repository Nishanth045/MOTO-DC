import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { app } from '../src/app.js'
import { addresses, coupons, products, refreshTokens, storeSettings, users } from '../src/data/store.js'
import { env } from '../src/config/environment.js'
import { hashPassword } from '../src/utils/password.js'
import { expireOtpChallengeForTest } from '../src/services/auth.service.js'
import {
    clearCapturedTestEmails,
    getCapturedTestEmails,
    getCapturedTestOtp,
    setTestOtpDeliveryFailure,
    setTestSmtpTransport,
} from '../src/services/email.service.js'
import { resolveApiOrigin } from '../../src/lib/apiOrigin.js'
import {
    formatProductRecord,
    formatRupees,
    getFitmentBadge,
    getNumericPrice,
    getProductCtaLabel,
    getStoredCompatibilityText,
    hasMultipleVariants,
} from '../../src/lib/productFormat.js'
import { parseSearchQuery } from '../../src/data/bikeData.js'

const server = app.listen(0)
const baseUrl = `http://localhost:${server.address().port}`

const request = (path, options = {}) => fetch(`${baseUrl}${path}`, { ...options, headers: { 'content-type': 'application/json', ...options.headers } })
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex')

async function signup(options) {
    const payload = JSON.parse(options.body)
    const response = await request('/api/v1/auth/register', options)
    if (response.status !== 202) return response
    const result = await response.json()
    assert.equal(result.data.verificationRequired, true)
    assert.equal(result.data.accessToken, undefined)
    const code = getCapturedTestOtp(`signup:${payload.email.trim().toLowerCase()}`)
    assert.match(code, /^\d{6}$/)
    return request('/api/v1/auth/register', { ...options, body: JSON.stringify({ ...payload, code }) })
}

async function verifiedAdminHeaders() {
    const email = 'store-admin@example.com'
    const password = crypto.randomBytes(24).toString('hex')
    const original = { ADMIN_EMAIL: env.ADMIN_EMAIL, ADMIN_PASSWORD_HASH: env.ADMIN_PASSWORD_HASH }
    try {
        env.ADMIN_EMAIL = email
        env.ADMIN_PASSWORD_HASH = await hashPassword(password)
        const start = await request('/api/admin/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
        assert.equal(start.status, 200)
        const otp = getCapturedTestOtp(`admin:${email}`)
        const verified = await request('/api/admin/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) })
        assert.equal(verified.status, 200)
        return { authorization: `Bearer ${(await verified.json()).data.accessToken}` }
    } finally {
        Object.assign(env, original)
    }
}

async function customerSession(email) {
    const response = await signup({ method: 'POST', body: JSON.stringify({ name: 'Test Customer', email, password: 'SecurePass1' }) })
    return (await response.json()).data
}

test('health endpoint is available', async () => {
    const response = await request('/health')
    assert.equal(response.status, 200)
    assert.equal((await response.json()).data.status, 'ok')
})

test('phone OTP creates a session and rotates refresh tokens', async () => {
    const requestOtp = await request('/api/v1/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone: '+919876543210' }) })
    const otpPayload = await requestOtp.json()
    assert.equal(requestOtp.status, 200)
    assert.equal('debugCode' in otpPayload.data, false)
    const capturedCode = getCapturedTestOtp('+919876543210')
    assert.match(capturedCode, /^\d{6}$/)
    const verify = await request('/api/v1/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone: '+919876543210', code: capturedCode }) })
    const session = await verify.json()
    assert.equal(verify.status, 200)
    assert.ok(session.data.accessToken)
    const refresh = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: session.data.refreshToken }) })
    assert.equal(refresh.status, 200)
    const rotated = await refresh.json()
    assert.notEqual(rotated.data.refreshToken, session.data.refreshToken)
})

test('email OTP verifies an email and creates a session', async () => {
    const email = 'email-test@example.com'
    const requestOtp = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const otpPayload = await requestOtp.json()
    assert.equal(requestOtp.status, 200)
    assert.equal('debugCode' in otpPayload.data, false)
    const capturedCode = getCapturedTestOtp(email)
    assert.match(capturedCode, /^\d{6}$/)
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: capturedCode }) })
    const session = await verify.json()
    assert.equal(verify.status, 200)
    assert.equal(session.data.user.email, email)
    assert.ok(session.data.accessToken)
})

test('registration creates a customer and never exposes passwordHash', async () => {
    const response = await signup({ method: 'POST', body: JSON.stringify({ name: '  Arun Rider  ', email: '  Register-Test@Example.com ', password: 'SecurePass1' }) })
    const payload = await response.json()
    assert.equal(response.status, 201)
    assert.equal(payload.data.user.name, 'Arun Rider')
    assert.equal(payload.data.user.email, 'register-test@example.com')
    assert.equal(payload.data.user.role, 'CUSTOMER')
    assert.equal('passwordHash' in payload.data.user, false)
    assert.ok(payload.data.accessToken)
    assert.ok(payload.data.refreshToken)
})

test('registration rejects duplicate emails case-insensitively', async () => {
    const first = await signup({ method: 'POST', body: JSON.stringify({ name: 'Duplicate One', email: 'duplicate-test@example.com', password: 'SecurePass1' }) })
    assert.equal(first.status, 201)
    const duplicate = await signup({ method: 'POST', body: JSON.stringify({ name: 'Duplicate Two', email: ' DUPLICATE-TEST@example.com ', password: 'SecurePass1' }) })
    assert.equal(duplicate.status, 409)
    assert.equal((await duplicate.json()).error.code, 'ACCOUNT_EXISTS')
})

test('registration rejects invalid email, invalid password, missing fields, and admin role injection', async () => {
    const invalidEmail = await signup({ method: 'POST', body: JSON.stringify({ name: 'Rider', email: 'not-an-email', password: 'SecurePass1' }) })
    assert.equal(invalidEmail.status, 400)
    const invalidPassword = await signup({ method: 'POST', body: JSON.stringify({ name: 'Rider', email: 'invalid-password@example.com', password: 'weakpass' }) })
    assert.equal(invalidPassword.status, 400)
    const missingName = await signup({ method: 'POST', body: JSON.stringify({ email: 'missing-name@example.com', password: 'SecurePass1' }) })
    assert.equal(missingName.status, 400)
    const injectedRole = await signup({ method: 'POST', body: JSON.stringify({ name: 'Attempted Admin', email: 'attempted-admin@example.com', password: 'SecurePass1', role: 'ADMIN' }) })
    const injectedPayload = await injectedRole.json()
    assert.equal(injectedRole.status, 201)
    assert.equal(injectedPayload.data.user.role, 'CUSTOMER')
})

test('customer login accepts correct credentials and returns a safe customer session', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Login Customer', email: 'login-customer@example.com', password: 'SecurePass1' }) })
    assert.equal(register.status, 201)
    const response = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: ' LOGIN-CUSTOMER@example.com ', password: 'SecurePass1' }) })
    const payload = await response.json()
    assert.equal(response.status, 200)
    assert.equal(payload.data.user.role, 'CUSTOMER')
    assert.equal('passwordHash' in payload.data.user, false)
    assert.ok(payload.data.accessToken)
    assert.ok(payload.data.refreshToken)
})

test('storefront password login keeps a provisioned admin in customer mode', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Provisioned Admin', email: 'provisioned-admin@example.com', password: 'SecurePass1' }) })
    assert.equal(register.status, 201)
    users.get('email:provisioned-admin@example.com').role = 'ADMIN'
    const response = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'provisioned-admin@example.com', password: 'SecurePass1' }) })
    const payload = await response.json()
    assert.equal(response.status, 200)
    assert.equal(payload.data.user.role, 'CUSTOMER')
    assert.equal('passwordHash' in payload.data.user, false)
})

test('login rejects incorrect passwords, nonexistent accounts, and invalid input safely', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Login Failure', email: 'login-failure@example.com', password: 'SecurePass1' }) })
    assert.equal(register.status, 201)
    const wrongPassword = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'login-failure@example.com', password: 'WrongPass1' }) })
    const wrongPayload = await wrongPassword.json()
    assert.equal(wrongPassword.status, 401)
    assert.equal(wrongPayload.error.code, 'INVALID_CREDENTIALS')
    assert.equal(wrongPayload.error.message, 'Email or password is incorrect')
    const missingAccount = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'missing-login@example.com', password: 'WrongPass1' }) })
    const missingPayload = await missingAccount.json()
    assert.equal(missingAccount.status, 401)
    assert.deepEqual(missingPayload.error, wrongPayload.error)
    const invalidInput = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'not-an-email', password: 'short' }) })
    assert.equal(invalidInput.status, 400)
})

test('refresh rotates tokens and rejects reuse of the previous token', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Refresh Rider', email: 'refresh-rider@example.com', password: 'SecurePass1' }) })
    const session = (await register.json()).data
    const response = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
    const rotated = (await response.json()).data
    assert.equal(response.status, 200)
    assert.notEqual(rotated.refreshToken, session.refreshToken)
    assert.equal(refreshTokens.get(tokenHash(session.refreshToken)).revokedAt !== null, true)
    const reused = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
    assert.equal(reused.status, 401)
})

test('logout revokes a refresh token and logout-all revokes every user session', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Logout Rider', email: 'logout-rider@example.com', password: 'SecurePass1' }) })
    const session = (await register.json()).data
    const logout = await request('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
    assert.equal(logout.status, 200)
    const afterLogout = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
    assert.equal(afterLogout.status, 401)

    const login = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'logout-rider@example.com', password: 'SecurePass1' }) })
    const secondSession = (await login.json()).data
    const logoutAll = await request('/api/v1/auth/logout-all', { method: 'POST', headers: { authorization: `Bearer ${secondSession.accessToken}` } })
    assert.equal(logoutAll.status, 200)
    const afterLogoutAll = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: secondSession.refreshToken }) })
    assert.equal(afterLogoutAll.status, 401)
})

test('expired refresh tokens are rejected', async () => {
    const register = await signup({ method: 'POST', body: JSON.stringify({ name: 'Expired Rider', email: 'expired-rider@example.com', password: 'SecurePass1' }) })
    const session = (await register.json()).data
    refreshTokens.get(tokenHash(session.refreshToken)).expiresAt = Date.now() - 1
    const response = await request('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
    assert.equal(response.status, 401)
})

test('private APIs require a valid bearer token and ignore client identity headers', async () => {
    const missing = await request('/api/v1/cart')
    assert.equal(missing.status, 401)
    const malformed = await request('/api/v1/cart', { headers: { authorization: 'Bearer not-a-token', 'x-demo-user': 'another-user' } })
    assert.equal(malformed.status, 401)
    const session = await customerSession('auth-guard@example.com')
    const valid = await request('/api/v1/cart', { headers: { authorization: `Bearer ${session.accessToken}`, 'x-demo-user': 'attacker-selected-user' } })
    assert.equal(valid.status, 200)
    assert.equal(valid.headers.get('x-user-id'), null)
})

test('role authorization protects customer and admin APIs', async () => {
    const unauthenticated = await request('/api/v1/admin/dashboard')
    assert.equal(unauthenticated.status, 401)

    const customer = await customerSession('role-customer@example.com')
    const customerHeaders = { authorization: `Bearer ${customer.accessToken}` }
    const customerApi = await request('/api/v1/cart', { headers: customerHeaders })
    assert.equal(customerApi.status, 200)
    const customerAdminApi = await request('/api/v1/admin/dashboard', { headers: customerHeaders })
    assert.equal(customerAdminApi.status, 403)

    const adminHeaders = await verifiedAdminHeaders()
    const adminApi = await request('/api/v1/admin/dashboard', { headers: adminHeaders })
    assert.equal(adminApi.status, 200)

    const modifiedClientRole = await request('/api/v1/admin/dashboard', { headers: { ...customerHeaders, 'x-user-role': 'ADMIN' } })
    assert.equal(modifiedClientRole.status, 403)
})

test('customers cannot access another customer data', async () => {
    const customerA = await customerSession('owner-a@example.com')
    const customerB = await customerSession('owner-b@example.com')
    const headersA = { authorization: `Bearer ${customerA.accessToken}` }
    const headersB = { authorization: `Bearer ${customerB.accessToken}` }

    const addCart = await request('/api/v1/cart/items', { method: 'POST', headers: headersA, body: JSON.stringify({ productId: 'prod_apex-carbon', quantity: 1 }) })
    assert.equal(addCart.status, 201)
    const cartB = await request('/api/v1/cart', { headers: headersB })
    const cartBPayload = await cartB.json()
    assert.equal(cartBPayload.data.items.length, 0)

    const wishlistA = await request('/api/v1/wishlist/prod_apex-carbon', { method: 'POST', headers: headersA })
    assert.ok([200, 201].includes(wishlistA.status))
    const wishlistB = await request('/api/v1/wishlist', { headers: headersB })
    assert.deepEqual((await wishlistB.json()).data, [])

    const addressA = await request('/api/v1/addresses', { method: 'POST', headers: headersA, body: JSON.stringify({ line1: '1 Rider Road', city: 'Coimbatore', state: 'Tamil Nadu', postalCode: '641001' }) })
    const addressId = (await addressA.json()).data.id
    const addressB = await request(`/api/v1/addresses/${addressId}`, { headers: headersB })
    assert.equal(addressB.status, 404)

    const orderA = await request('/api/v1/orders', { method: 'POST', headers: headersA })
    const orderId = (await orderA.json()).data.id
    const orderB = await request(`/api/v1/orders/${orderId}`, { headers: headersB })
    assert.equal(orderB.status, 404)

    const reviewA = await request('/api/v1/reviews', { method: 'POST', headers: headersA, body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 5, body: 'Great fit' }) })
    const reviewId = (await reviewA.json()).data.id
    const reviewB = await request(`/api/v1/reviews/${reviewId}`, { headers: headersB })
    assert.equal(reviewB.status, 404)

    const profileB = await request('/api/v1/profile', { headers: headersB })
    assert.equal((await profileB.json()).data.email, 'owner-b@example.com')
})

test('cart requires authentication and validates ownership, products, and quantities', async () => {
    const unauthenticated = await request('/api/v1/cart')
    assert.equal(unauthenticated.status, 401)

    const session = await customerSession('cart-validation@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }
    const invalidProduct = await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'missing-product', quantity: 1, userId: 'another-user' }) })
    assert.equal(invalidProduct.status, 404)

    for (const quantity of [0, -1, 1.5, '2']) {
        const response = await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', quantity, userId: 'another-user' }) })
        assert.equal(response.status, 400)
    }

    const valid = await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', quantity: 1, userId: 'another-user' }) })
    assert.equal(valid.status, 201)
    const cart = await valid.json()
    assert.equal(cart.data.items[0].quantity, 1)
})

test('wishlist validates products, prevents duplicates, and remains user-owned', async () => {
    const customerA = await customerSession('wishlist-validation-a@example.com')
    const customerB = await customerSession('wishlist-validation-b@example.com')
    const headersA = { authorization: `Bearer ${customerA.accessToken}` }
    const headersB = { authorization: `Bearer ${customerB.accessToken}` }

    const missingProduct = await request('/api/v1/wishlist/missing-product', { method: 'POST', headers: headersA })
    assert.equal(missingProduct.status, 404)
    const add = await request('/api/v1/wishlist/prod-led-indicators', { method: 'POST', headers: headersA })
    assert.ok([200, 201].includes(add.status))
    const ownerItems = (await add.json()).data
    assert.equal(ownerItems.filter((item) => item === 'prod-led-indicators' || item.id === 'prod-led-indicators').length, 1)
    const secondToggle = await request('/api/v1/wishlist/prod-led-indicators', { method: 'POST', headers: headersA })
    assert.equal(secondToggle.status, 200)
    assert.deepEqual((await secondToggle.json()).data, [])

    const addAgain = await request('/api/v1/wishlist/prod-led-indicators', { method: 'POST', headers: headersA })
    assert.ok([200, 201].includes(addAgain.status))
    const otherUser = await request('/api/v1/wishlist', { headers: headersB })
    assert.deepEqual((await otherUser.json()).data, [])
    const otherDelete = await request('/api/v1/wishlist/prod-led-indicators', { method: 'DELETE', headers: headersB })
    assert.equal(otherDelete.status, 200)
    const ownerAfter = await request('/api/v1/wishlist', { headers: headersA })
    assert.equal((await ownerAfter.json()).data.length, 1)
})

test('expired access tokens are rejected without exposing token details', async () => {
    const expired = jwt.sign({ sub: 'expired-user', role: 'CUSTOMER' }, env.JWT_ACCESS_SECRET, { expiresIn: -1 })
    const response = await request('/api/v1/cart', { headers: { authorization: `Bearer ${expired}` } })
    const payload = await response.json()
    assert.equal(response.status, 401)
    assert.equal(payload.error.code, 'INVALID_ACCESS_TOKEN')
    assert.equal(JSON.stringify(payload).includes(expired), false)
})

test('customer sessions cannot access admin APIs', async () => {
    const email = 'customer-admin-test@example.com'
    const requestOtp = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const otpPayload = await requestOtp.json()
    assert.equal('debugCode' in otpPayload.data, false)
    const code = getCapturedTestOtp(email)
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code }) })
    const session = await verify.json()
    const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
    assert.equal(response.status, 403)
    assert.equal((await response.json()).error.code, 'FORBIDDEN')
})

test('regular email OTP with admin email only grants customer role', async () => {
    const email = 'admin@motodc.co'
    const requestOtp = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const otpPayload = await requestOtp.json()
    assert.equal('debugCode' in otpPayload.data, false)
    const code = getCapturedTestOtp(email)
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code }) })
    const session = await verify.json()
    assert.equal(session.data.user.role, 'CUSTOMER')
    const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
    assert.equal(response.status, 403)
})

test('admin dashboard requires particular email and password with OTP', async () => {
    const prevEmail = env.ADMIN_EMAIL
    const prevPass = env.ADMIN_PASSWORD
    const prevHash = env.ADMIN_PASSWORD_HASH

    const email = 'admin@motodc.co'
    const testPass = 'TestAdmin!Pass2026'
    env.ADMIN_EMAIL = email
    env.ADMIN_PASSWORD = testPass
    env.ADMIN_PASSWORD_HASH = await hashPassword(testPass)

    try {
        // 1. Wrong password rejected
        const badLogin = await request('/api/v1/auth/admin/login', { method: 'POST', body: JSON.stringify({ email, password: 'WrongPassword123!' }) })
        assert.equal(badLogin.status, 401)
        const badPayload = await badLogin.json()
        assert.equal(badPayload.error.code, 'INVALID_ADMIN_CREDENTIALS')

        // 2. Correct email and password triggers emailed OTP without returning OTP in API JSON
        clearCapturedTestEmails()
        const goodLogin = await request('/api/admin/auth/login', { method: 'POST', body: JSON.stringify({ email, password: testPass }) })
        assert.equal(goodLogin.status, 200)
        const loginPayload = await goodLogin.json()
        assert.equal('debugCode' in loginPayload.data, false)
        assert.equal('otp' in loginPayload.data, false)

        const captured = getCapturedTestEmails().find((m) => m.captureKey === `admin:${email}`)
        assert.ok(captured)
        assert.equal(captured.to, email)
        assert.match(captured.text, new RegExp(captured.otp))

        // 3. Verify emailed OTP grants ADMIN role
        const verify = await request('/api/admin/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp: captured.otp }) })
        assert.equal(verify.status, 200)
        const session = await verify.json()
        assert.equal(session.data.user.role, 'ADMIN')
        assert.ok(session.data.accessToken)

        // 4. Access admin dashboard with ADMIN token
        const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
        assert.equal(response.status, 200)
        assert.equal((await response.json()).data.metrics.products > 0, true)
    } finally {
        env.ADMIN_EMAIL = prevEmail
        env.ADMIN_PASSWORD = prevPass
        env.ADMIN_PASSWORD_HASH = prevHash
    }
})

test('cart accepts a product and creates an order', async () => {
    const session = await customerSession('cart-order@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }
    const add = await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', quantity: 1 }) })
    assert.equal(add.status, 201)
    const order = await request('/api/v1/orders', { method: 'POST', headers })
    const payload = await order.json()
    assert.equal(order.status, 201)
    assert.equal(payload.data.status, 'PAYMENT_PENDING')
    const cart = await request('/api/v1/cart', { headers })
    assert.equal((await cart.json()).data.items.length, 0)
})

test('cart rejects quantities above available stock', async () => {
    const session = await customerSession('cart-stock@example.com')
    const response = await request('/api/v1/cart/items', { method: 'POST', headers: { authorization: `Bearer ${session.accessToken}` }, body: JSON.stringify({ productId: 'prod_gp-suit', quantity: 4 }) })
    assert.equal(response.status, 409)
    assert.equal((await response.json()).error.code, 'INSUFFICIENT_STOCK')
})

test('wishlist toggles products for a customer', async () => {
    const session = await customerSession('wishlist-test@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }
    const add = await request('/api/v1/wishlist/prod_apex-carbon', { method: 'POST', headers })
    assert.ok([200, 201].includes(add.status))
    const added = await add.json()
    assert.ok(added.data.some((item) => item.id === 'prod_apex-carbon' || item === 'prod_apex-carbon'))

    const list = await request('/api/v1/wishlist', { headers })
    assert.equal(list.status, 200)
    assert.ok((await list.json()).data.some((item) => item.id === 'prod_apex-carbon' || item === 'prod_apex-carbon'))

    const remove = await request('/api/v1/wishlist/prod_apex-carbon', { method: 'DELETE', headers })
    assert.equal(remove.status, 200)
    assert.deepEqual((await remove.json()).data, [])
})

test('orders preserve purchase prices and shipping address snapshots', async () => {
    const session = await customerSession('historical-order@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }
    const originalPrice = products.find((product) => product.id === 'prod-chain-sprocket-kit').price
    const add = await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod-chain-sprocket-kit', quantity: 1 }) })
    assert.equal(add.status, 201)
    const addressResponse = await request('/api/v1/addresses', { method: 'POST', headers, body: JSON.stringify({ line1: '123 Old Street', city: 'Coimbatore', state: 'Tamil Nadu', postalCode: '641001' }) })
    const address = (await addressResponse.json()).data
    const orderResponse = await request('/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({ addressId: address.id, price: 1 }) })
    assert.equal(orderResponse.status, 201)
    const order = (await orderResponse.json()).data
    products.find((product) => product.id === 'prod-chain-sprocket-kit').price = 99999
    addresses.get(address.id).line1 = '456 New Street'
    const historical = (await (await request(`/api/v1/orders/${order.id}`, { headers })).json()).data
    assert.equal(historical.items[0].unitPrice, originalPrice)
    assert.equal(historical.subtotal, originalPrice)
    assert.equal(historical.shippingAddressLine1, '123 Old Street')
})

test('admin product deletion is soft and does not remove historical order data', async () => {
    const session = await customerSession('soft-delete-order@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }
    await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod-front-brake-pads', quantity: 1 }) })
    const order = (await (await request('/api/v1/orders', { method: 'POST', headers })).json()).data
    const adminHeaders = await verifiedAdminHeaders()
    const deletion = await request('/api/v1/admin/products/prod-front-brake-pads', { method: 'DELETE', headers: adminHeaders })
    assert.equal(deletion.status, 200)
    assert.equal((await deletion.json()).data.isDeleted, true)
    assert.equal((await request('/api/v1/products/prod-front-brake-pads')).status, 404)
    const historical = (await (await request(`/api/v1/orders/${order.id}`, { headers })).json()).data
    assert.equal(historical.items[0].unitPrice > 0, true)
    assert.equal(historical.items[0].productId, 'prod-front-brake-pads')
})

test('malformed JSON uses the API error format', async () => {
    const response = await fetch(`${baseUrl}/api/v1/cart/items`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })
    assert.equal(response.status, 400)
    assert.equal((await response.json()).error.code, 'INVALID_JSON')
})

test('reviews require authentication', async () => {
    const res = await request('/api/v1/reviews', { method: 'POST', body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 5 }) })
    assert.equal(res.status, 401)
})

test('review submission validates rating and text bounds', async () => {
    const session = await customerSession('review-val@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }

    // Rating < 1
    const lowRating = await request('/api/v1/reviews', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 0 }) })
    assert.equal(lowRating.status, 400)

    // Rating > 5
    const highRating = await request('/api/v1/reviews', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 6 }) })
    assert.equal(highRating.status, 400)

    // Non-integer rating
    const floatRating = await request('/api/v1/reviews', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 4.5 }) })
    assert.equal(floatRating.status, 400)

    // Missing rating
    const noRating = await request('/api/v1/reviews', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon' }) })
    assert.equal(noRating.status, 400)

    // Excessive text length
    const longText = await request('/api/v1/reviews', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_apex-carbon', rating: 5, body: 'a'.repeat(1001) }) })
    assert.equal(longText.status, 400)
})

test('review submission verifies purchase: User -> Order -> OrderItem -> Product', async () => {
    const session = await customerSession('unpurchased-reviewer@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }

    // Attempt to review product before purchasing
    const unpurchased = await request('/api/v1/reviews', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId: 'prod_gp-suit', rating: 5, body: 'Great product' }),
    })
    assert.equal(unpurchased.status, 403)
    const err = await unpurchased.json()
    assert.equal(err.error.code, 'PURCHASE_REQUIRED')

    // Purchase product
    await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_gp-suit', quantity: 1 }) })
    const orderRes = await request('/api/v1/orders', { method: 'POST', headers })
    assert.equal(orderRes.status, 201)

    // Now review succeeds
    const purchased = await request('/api/v1/reviews', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId: 'prod_gp-suit', rating: 5, body: 'Verified clutch cable fit!' }),
    })
    assert.equal(purchased.status, 201)
    const reviewData = (await purchased.json()).data
    assert.equal(reviewData.productId, 'prod_gp-suit')
    assert.equal(reviewData.rating, 5)
    assert.equal(reviewData.body, 'Verified clutch cable fit!')
})

test('review submission prevents duplicate reviews: UNIQUE(userId, productId)', async () => {
    const session = await customerSession('duplicate-reviewer@example.com')
    const headers = { authorization: `Bearer ${session.accessToken}` }

    // Purchase product
    await request('/api/v1/cart/items', { method: 'POST', headers, body: JSON.stringify({ productId: 'prod-alloy-brake-levers', quantity: 1 }) })
    await request('/api/v1/orders', { method: 'POST', headers })

    // First review succeeds
    const firstReview = await request('/api/v1/reviews', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId: 'prod-alloy-brake-levers', rating: 4, body: 'Solid mirrors' }),
    })
    assert.equal(firstReview.status, 201)

    // Second review for same product is rejected
    const duplicateReview = await request('/api/v1/reviews', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId: 'prod-alloy-brake-levers', rating: 5, body: 'Trying duplicate review' }),
    })
    assert.equal(duplicateReview.status, 409)
    assert.equal((await duplicateReview.json()).error.code, 'DUPLICATE_REVIEW')
})

test('review ownership prevents unauthorized edits and deletions', async () => {
    const ownerSession = await customerSession('review-owner@example.com')
    const ownerHeaders = { authorization: `Bearer ${ownerSession.accessToken}` }

    const attackerSession = await customerSession('review-attacker@example.com')
    const attackerHeaders = { authorization: `Bearer ${attackerSession.accessToken}` }

    // Owner purchases and reviews
    await request('/api/v1/cart/items', { method: 'POST', headers: ownerHeaders, body: JSON.stringify({ productId: 'prod-led-indicators', quantity: 1 }) })
    await request('/api/v1/orders', { method: 'POST', headers: ownerHeaders })

    const createRes = await request('/api/v1/reviews', {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({ productId: 'prod-led-indicators', rating: 5, body: 'Original review' }),
    })
    assert.equal(createRes.status, 201)
    const reviewId = (await createRes.json()).data.id

    // Attacker tries to view private review details or edit
    const unauthorizedEdit = await request(`/api/v1/reviews/${reviewId}`, {
        method: 'PUT',
        headers: attackerHeaders,
        body: JSON.stringify({ rating: 1, body: 'Tampered review' }),
    })
    assert.equal(unauthorizedEdit.status, 403)

    // Attacker tries to delete
    const unauthorizedDelete = await request(`/api/v1/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: attackerHeaders,
    })
    assert.equal(unauthorizedDelete.status, 403)

    // Owner edits their own review
    const ownerEdit = await request(`/api/v1/reviews/${reviewId}`, {
        method: 'PUT',
        headers: ownerHeaders,
        body: JSON.stringify({ rating: 4, body: 'Updated after 500km ride' }),
    })
    assert.equal(ownerEdit.status, 200)
    const updatedData = (await ownerEdit.json()).data
    assert.equal(updatedData.rating, 4)
    assert.equal(updatedData.body, 'Updated after 500km ride')

    // Public product reviews endpoint reflects updated review
    const productReviews = await request('/api/v1/products/prod-led-indicators/reviews')
    assert.equal(productReviews.status, 200)
    const reviewsList = (await productReviews.json()).data.items
    assert.ok(reviewsList.some((r) => r.id === reviewId && r.rating === 4))

    // Owner deletes their own review
    const ownerDelete = await request(`/api/v1/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: ownerHeaders,
    })
    assert.equal(ownerDelete.status, 200)

    // Check review is deleted
    const checkDeleted = await request(`/api/v1/reviews/${reviewId}`, { headers: ownerHeaders })
    assert.equal(checkDeleted.status, 404)
})

test('bikes and categories endpoints return catalog metadata cleanly', async () => {
    const brandsRes = await request('/api/v1/bikes/brands')
    assert.equal(brandsRes.status, 200)
    const brandsJson = await brandsRes.json()
    assert.equal(brandsJson.data.length, 19)

    const reRes = await request('/api/v1/bikes/brands/royal-enfield')
    assert.equal(reRes.status, 200)
    const reJson = await reRes.json()
    assert.equal(reJson.data.name, 'Royal Enfield')
    assert.ok(reJson.data.models.length > 0)

    const missingBrand = await request('/api/v1/bikes/brands/does-not-exist-moto')
    assert.equal(missingBrand.status, 404)

    const catsRes = await request('/api/v1/categories')
    assert.equal(catsRes.status, 200)
    const catsJson = await catsRes.json()
    assert.ok(catsJson.data.length >= 11)
})

test('password recovery requests OTP and resets customer password securely', async () => {
    const email = 'reset-rider@example.com'
    const signedUp = await signup({
        method: 'POST',
        body: JSON.stringify({ name: 'Reset Rider', email, password: 'InitialPass1' }),
    })
    const originalSession = (await signedUp.json()).data

    const forgotRes = await request('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
    })
    assert.equal(forgotRes.status, 200)
    const forgotPayload = await forgotRes.json()
    assert.equal('debugCode' in forgotPayload.data, false)
    const resetOtp = getCapturedTestOtp(`reset:${email}`)
    assert.match(resetOtp, /^\d{6}$/)

    const weakReset = await request('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetOtp, newPassword: 'short' }),
    })
    assert.equal(weakReset.status, 400)

    const wrongCodeReset = await request('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetOtp === '111111' ? '222222' : '111111', newPassword: 'UpdatedPass9' }),
    })
    assert.equal(wrongCodeReset.status, 400)

    const resetRes = await request('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetOtp, newPassword: 'UpdatedPass9' }),
    })
    assert.equal(resetRes.status, 200)

    const reusedCode = await request('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetOtp, newPassword: 'AnotherPass9' }),
    })
    assert.equal(reusedCode.status, 400)

    const oldRefresh = await request('/api/v1/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: originalSession.refreshToken }),
    })
    assert.equal(oldRefresh.status, 401)

    const oldLogin = await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: 'InitialPass1' }),
    })
    assert.equal(oldLogin.status, 401)

    const newLogin = await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: 'UpdatedPass9' }),
    })
    assert.equal(newLogin.status, 200)
})

test('password sign-in preserves spaces and Unicode and requires an exact password match', async () => {
    const email = 'exact-password@example.com'
    const password = ' Long தமிழ் Pass9! '
    const registration = await signup({
        method: 'POST',
        body: JSON.stringify({ name: 'Password Test', email, password }),
    })
    assert.equal(registration.status, 201)
    const saved = users.get(`email:${email}`)
    assert.ok(saved.passwordHash)
    assert.notEqual(saved.passwordHash, password)
    for (const candidate of [password.trim(), password.replace('Pass', 'pass'), 'WrongPassword9']) {
        const response = await request('/api/v1/auth/login', {
            method: 'POST', body: JSON.stringify({ email, password: candidate }),
        })
        assert.equal(response.status, 401)
    }
    const response = await request('/api/v1/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
    })
    assert.equal(response.status, 200)
    const payload = await response.json()
    assert.equal('password' in payload.data.user, false)
    assert.equal('passwordHash' in payload.data.user, false)
})

test('checkout honors Idempotency-Key and rejects simulated online payments in strict mode', async () => {
    const prevSimulated = env.ALLOW_SIMULATED_PAYMENTS
    env.ALLOW_SIMULATED_PAYMENTS = false
    try {
        const session = await customerSession('idem-rider@example.com')
        const headers = {
            authorization: `Bearer ${session.accessToken}`,
            'Idempotency-Key': 'idem-test-key-001',
        }
        const prod = products.find((p) => p.id === 'prod-led-indicators')
        assert.ok(prod)
        const initialStock = prod.stock

        await request('/api/v1/cart/items', {
            method: 'POST',
            headers: { authorization: `Bearer ${session.accessToken}` },
            body: JSON.stringify({ productId: prod.id, quantity: 1 }),
        })

        const orderRes1 = await request('/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({}) })
        assert.equal(orderRes1.status, 201)
        const order1 = (await orderRes1.json()).data

        // Second identical request with same Idempotency-Key must return the same order without double stock deduction
        const orderRes2 = await request('/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({}) })
        assert.equal(orderRes2.status, 200)
        const order2 = (await orderRes2.json()).data
        assert.equal(order2.id, order1.id)
        assert.equal(prod.stock, initialStock - 1)

        // Simulated non-COD online payment via /pay must be rejected when ALLOW_SIMULATED_PAYMENTS=false
        const simPay = await request(`/api/v1/orders/${order1.id}/pay`, {
            method: 'POST',
            headers: { authorization: `Bearer ${session.accessToken}` },
            body: JSON.stringify({ method: 'CARD' }),
        })
        assert.equal(simPay.status, 400)
        assert.equal((await simPay.json()).error.code, 'USE_RAZORPAY_CHECKOUT')

        // COD succeeds cleanly
        const codPay = await request(`/api/v1/orders/${order1.id}/pay`, {
            method: 'POST',
            headers: { authorization: `Bearer ${session.accessToken}` },
            body: JSON.stringify({ method: 'COD' }),
        })
        assert.equal(codPay.status, 200)
        assert.equal((await codPay.json()).data.order.status, 'CONFIRMED')
    } finally {
        env.ALLOW_SIMULATED_PAYMENTS = prevSimulated
    }
})

// Exercise the server's provider order binding and capture check without transferring money.
async function mockGateway(t, order, headers, orderId, paymentId) {
    const original = globalThis.fetch
    const saved = { RAZORPAY_KEY_ID: env.RAZORPAY_KEY_ID, RAZORPAY_WEBHOOK_SECRET: env.RAZORPAY_WEBHOOK_SECRET }
    Object.assign(env, { RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_WEBHOOK_SECRET: env.RAZORPAY_WEBHOOK_SECRET || 'local-fixture' })
    t.after(() => Object.assign(env, saved))
    const captured = { id: paymentId, order_id: orderId, amount: order.total * 100, currency: 'INR', captured: true, status: 'captured' }
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        if (String(url).startsWith(baseUrl + '/')) return original(url, init)
        if (url === 'https://api.razorpay.com/v1/orders') {
            assert.equal(JSON.parse(init.body).amount, captured.amount)
            return Response.json({ id: orderId, amount: captured.amount, currency: 'INR' })
        }
        assert.equal(url, 'https://api.razorpay.com/v1/payments/' + paymentId)
        return Response.json(captured)
    })
    const create = () => request('/api/v1/payments/razorpay/order', { method: 'POST', headers, body: JSON.stringify({ orderId: order.id }) })
    assert.equal((await create()).status, 201)
    assert.equal((await create()).status, 200)
    return captured
}

test('Razorpay payment signature verification and webhook HMAC validation reject tampering and accept valid HMAC', async (t) => {
    const prevKeySecret = env.RAZORPAY_KEY_SECRET
    const prevWebhookSecret = env.RAZORPAY_WEBHOOK_SECRET
    env.RAZORPAY_KEY_SECRET = 'test_rzp_key_secret_123456'
    env.RAZORPAY_WEBHOOK_SECRET = 'test_rzp_webhook_secret_123456'

    try {
        const session = await customerSession('rzp-rider@example.com')
        const headers = { authorization: `Bearer ${session.accessToken}` }

        await request('/api/v1/cart/items', {
            method: 'POST',
            headers,
            body: JSON.stringify({ productId: 'prod-led-indicators', quantity: 1 }),
        })
        const orderRes = await request('/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({}) })
        const order = (await orderRes.json()).data

        // Invalid signature rejected
        const badVerify = await request('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                orderId: order.id,
                razorpay_order_id: 'order_Test12345',
                razorpay_payment_id: 'pay_Test12345',
                razorpay_signature: 'invalid_hex_signature_0000000000',
            }),
        })
        assert.equal(badVerify.status, 400)
        assert.equal((await badVerify.json()).error.code, 'INVALID_PAYMENT_SIGNATURE')

        // Valid HMAC signature accepted
        const rzpOrderId = 'order_TestValid01'
        const rzpPaymentId = 'pay_TestValid01'
        const validSig = crypto
            .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
            .update(`${rzpOrderId}|${rzpPaymentId}`)
            .digest('hex')

        const fixture = await mockGateway(t, order, headers, rzpOrderId, rzpPaymentId)
        const verify = () => request('/api/v1/payments/razorpay/verify', {
            method: 'POST', headers, body: JSON.stringify({ orderId: order.id, razorpay_order_id: rzpOrderId,
                razorpay_payment_id: rzpPaymentId, razorpay_signature: validSig }),
        })
        fixture.amount++
        assert.equal((await verify()).status, 409)
        fixture.amount--
        fixture.captured = false
        assert.equal((await verify()).status, 409)
        fixture.captured = true
        const goodVerify = await request('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                orderId: order.id,
                razorpay_order_id: rzpOrderId,
                razorpay_payment_id: rzpPaymentId,
                razorpay_signature: validSig,
            }),
        })
        assert.equal(goodVerify.status, 200)
        const verifyPayload = await goodVerify.json()
        assert.equal(verifyPayload.data.order.status, 'PAID')
        assert.equal(verifyPayload.data.payment.status, 'CAPTURED')

        // Webhook with bad signature rejected
        const webhookBody = JSON.stringify({ event: 'order.paid', payload: {} })
        const badWebhook = await request('/api/v1/payments/razorpay/webhook', {
            method: 'POST',
            headers: { 'x-razorpay-signature': 'tampered' },
            body: webhookBody,
        })
        assert.equal(badWebhook.status, 401)

        // Webhook with valid HMAC accepted
        const webhookSig = crypto
            .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
            .update(Buffer.from(webhookBody, 'utf8'))
            .digest('hex')
        const goodWebhook = await request('/api/v1/payments/razorpay/webhook', {
            method: 'POST',
            headers: { 'x-razorpay-signature': webhookSig },
            body: webhookBody,
        })
        assert.equal(goodWebhook.status, 200)
    } finally {
        env.RAZORPAY_KEY_SECRET = prevKeySecret
        env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret
    }
})

test('admin fitment and category routes persist via authenticated admin token', async () => {
    const headers = await verifiedAdminHeaders()

    const fitCreate = await request('/api/v1/admin/fitment', {
        method: 'POST',
        headers,
        body: JSON.stringify({
            productId: 'prod-led-indicators',
            brandName: 'Royal Enfield',
            modelName: 'Classic 350',
            yearFrom: 2021,
            yearTo: 2026,
            notes: 'Direct Bolt-On',
        }),
    })
    assert.equal(fitCreate.status, 201)
    const createdFit = (await fitCreate.json()).data

    const fitList = await request('/api/v1/admin/fitment?productId=prod-led-indicators', { headers })
    assert.equal(fitList.status, 200)
    assert.ok((await fitList.json()).data.fitments.some((f) => f.id === createdFit.id))

    const fitDel = await request(`/api/v1/admin/fitment/${createdFit.id}`, {
        method: 'DELETE',
        headers,
    })
    assert.equal(fitDel.status, 200)
})

test('resolveApiOrigin prevents double /api/v1/api/v1 URLs in proxy and explicit modes', () => {
    assert.equal(resolveApiOrigin(''), '')
    assert.equal(resolveApiOrigin('http://localhost:5000'), 'http://localhost:5000')
    assert.equal(resolveApiOrigin('http://localhost:5000/'), 'http://localhost:5000')
    assert.equal(resolveApiOrigin('http://localhost:5000/api/v1'), 'http://localhost:5000')
    assert.equal(resolveApiOrigin('http://localhost:5000/api/v1/'), 'http://localhost:5000')
    assert.equal(`${resolveApiOrigin('http://localhost:5000/api/v1')}/api/v1/products`, 'http://localhost:5000/api/v1/products')
})

test('OTP lifecycle enforces incorrect, expired, reused, delivery failure, retry, and admin email restriction', async () => {
    const email = 'otp-lifecycle@example.com'
    clearCapturedTestEmails()

    // 1. Incorrect OTP rejected without issuing tokens
    await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const captured1 = getCapturedTestOtp(email)
    const wrongCode = captured1 === '000000' ? '999999' : '000000'
    const badOtp = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: wrongCode }) })
    assert.equal(badOtp.status, 400)
    assert.equal((await badOtp.json()).error.code, 'INVALID_OTP')

    // 2. Valid captured OTP succeeds once, and reuse is rejected
    const goodOtp = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: captured1 }) })
    assert.equal(goodOtp.status, 200)
    assert.ok((await goodOtp.json()).data.accessToken)

    const reuseOtp = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: captured1 }) })
    assert.equal(reuseOtp.status, 400)
    assert.equal((await reuseOtp.json()).error.code, 'OTP_EXPIRED')

    // 3. Expired OTP rejected
    await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const captured2 = getCapturedTestOtp(email)
    await expireOtpChallengeForTest(email)
    const expiredRes = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: captured2 }) })
    assert.equal(expiredRes.status, 400)
    assert.equal((await expiredRes.json()).error.code, 'OTP_EXPIRED')

    // 4. Delivery failure returns 503 cleanly and allows immediate retry
    setTestOtpDeliveryFailure(true)
    const failedDelivery = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    assert.equal(failedDelivery.status, 503)
    assert.equal((await failedDelivery.json()).error.code, 'OTP_DELIVERY_FAILED')

    setTestOtpDeliveryFailure(false)
    const retryDelivery = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    assert.equal(retryDelivery.status, 200)
    const capturedRetry = getCapturedTestOtp(email)
    const retryVerify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: capturedRetry }) })
    assert.equal(retryVerify.status, 200)

    // 5. Admin restriction rejects non-admin emails
    const nonAdmin = await request('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'not-admin@example.com', password: 'SomePassword123!' }),
    })
    assert.equal(nonAdmin.status, 401)
})

test('checkout calculates server totals, supports cancellation stock recovery, idempotent verify, and isolates orders across customers', async (t) => {
    const prevSecret = env.RAZORPAY_KEY_SECRET
    env.RAZORPAY_KEY_SECRET = 'test_secret_iso_123456'
    try {
        const owner = await customerSession('order-owner-iso@example.com')
        const other = await customerSession('order-other-iso@example.com')
        const ownerHeaders = { authorization: `Bearer ${owner.accessToken}` }
        const otherHeaders = { authorization: `Bearer ${other.accessToken}` }

        const prod = products.find((p) => p.id === 'prod-led-indicators')
        const startStock = prod.stock

        // Tampered client price fields must be ignored in server totals
        await request('/api/v1/cart/items', {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ productId: prod.id, quantity: 2 }),
        })
        const createdRes = await request('/api/v1/orders', {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ total: 1, subtotal: 1 }),
        })
        assert.equal(createdRes.status, 201)
        const order = (await createdRes.json()).data
        assert.ok(order.total >= prod.price * 2)
        assert.equal(prod.stock, startStock - 2)

        // Other customer cannot view order by ID or tracking number
        assert.equal((await request(`/api/v1/orders/${order.id}`, { headers: otherHeaders })).status, 404)
        assert.equal((await request(`/api/v1/orders/track/${order.number}`, { headers: otherHeaders })).status, 404)

        // Owner can view tracking and verify Razorpay payment idempotently
        assert.equal((await request(`/api/v1/orders/track/${order.number}`, { headers: ownerHeaders })).status, 200)

        const rzpOrd = 'order_IsoVerify01'
        const rzpPay = 'pay_IsoVerify01'
        await mockGateway(t, order, ownerHeaders, rzpOrd, rzpPay)
        const sig = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${rzpOrd}|${rzpPay}`).digest('hex')
        const v1 = await request('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ orderId: order.id, razorpay_order_id: rzpOrd, razorpay_payment_id: rzpPay, razorpay_signature: sig }),
        })
        assert.equal(v1.status, 200)
        // Duplicate notification keeps stock untouched and succeeds idempotently
        const v2 = await request('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ orderId: order.id, razorpay_order_id: rzpOrd, razorpay_payment_id: rzpPay, razorpay_signature: sig }),
        })
        assert.equal(v2.status, 200)
        assert.equal((await v2.json()).alreadyVerified, true)
        assert.equal(prod.stock, startStock - 2)

        // Separate order cancellation restores stock cleanly
        await request('/api/v1/cart/items', {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ productId: prod.id, quantity: 1 }),
        })
        const cancelTargetRes = await request('/api/v1/orders', { method: 'POST', headers: ownerHeaders, body: JSON.stringify({}) })
        const cancelTarget = (await cancelTargetRes.json()).data
        assert.equal(prod.stock, startStock - 3)
        const cancelRes = await request(`/api/v1/orders/${cancelTarget.id}/cancel`, { method: 'POST', headers: ownerHeaders })
        assert.equal(cancelRes.status, 200)
        assert.equal((await cancelRes.json()).data.status, 'CANCELLED')
        assert.equal(prod.stock, startStock - 2)
    } finally {
        env.RAZORPAY_KEY_SECRET = prevSecret
    }
})

test('catalog filters by bike make/model, numeric price range, stock status, and sorts across full result set before pagination', async () => {
    const headers = await verifiedAdminHeaders()

    const createdIds = []
    const createCatalogProduct = async (body) => {
        const res = await request('/api/v1/admin/products', {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
        })
        assert.equal(res.status, 201)
        const item = (await res.json()).data
        createdIds.push(item.id)
        return item
    }

    try {
        // Unique marker token avoids interfering with seed store.js products while testing cross-page sorting & fitments
        const tagToken = 'FilterSpecAlpha'
        const pExpensiveRe = await createCatalogProduct({
            name: `${tagToken} Classic 350 Sump Guard`,
            brand: 'MotoDC',
            category: 'Accessories',
            price: 1200,
            stock: 4,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
        })
        const pMidRe = await createCatalogProduct({
            name: `${tagToken} Classic 350 Brake Pad`,
            brand: 'MotoDC',
            category: 'Brake Systems',
            price: 950,
            stock: 6,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
        })
        const pCheapReZeroStock = await createCatalogProduct({
            name: `${tagToken} Classic 350 Lever`,
            brand: 'MotoDC',
            category: 'Accessories',
            price: 199,
            stock: 0,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
        })
        const pOtherBike = await createCatalogProduct({
            name: `${tagToken} Duke 390 Mirror`,
            brand: 'MotoDC',
            category: 'Accessories',
            price: 800,
            stock: 3,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
        })
        const pUniversal = await createCatalogProduct({
            name: `${tagToken} Universal Bar End`,
            brand: 'MotoDC',
            category: 'Accessories',
            price: 550,
            stock: 5,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
        })

        for (const prod of [pExpensiveRe, pMidRe, pCheapReZeroStock]) {
            const fit = await request('/api/v1/admin/fitment', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    productId: prod.id,
                    brandName: 'Royal Enfield',
                    modelName: 'Classic 350',
                    yearFrom: 2021,
                    yearTo: 2026,
                    notes: 'OEM mount',
                }),
            })
            assert.equal(fit.status, 201)
        }
        const otherFit = await request('/api/v1/admin/fitment', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                productId: pOtherBike.id,
                brandName: 'KTM',
                modelName: 'Duke 390',
                yearFrom: 2020,
                yearTo: 2025,
                notes: 'Duke mount',
            }),
        })
        assert.equal(otherFit.status, 201)

        // 1. Bike make & model filter runs BEFORE pagination (excludes KTM-only, keeps Royal Enfield fit + UNIVERSAL = 4 items total)
        const page1Res = await request(`/api/v1/products?search=${tagToken}&company=royal-enfield&model=Classic%20350&sort=price-asc&page=1&limit=2`)
        assert.equal(page1Res.status, 200)
        const page1 = await page1Res.json()
        assert.equal(page1.data.total, 4)
        assert.equal(page1.data.totalPages, 2)
        // Full filtered sort must place 199 (0 stock) and 550 (Universal) on page 1 BEFORE 950 and 1200 lexicographically/across pages
        assert.deepEqual(page1.data.items.map((item) => item.id), [pCheapReZeroStock.id, pUniversal.id])

        const page2Res = await request(`/api/v1/products?search=${tagToken}&company=royal-enfield&model=Classic%20350&sort=price-asc&page=2&limit=2`)
        assert.equal(page2Res.status, 200)
        const page2 = await page2Res.json()
        assert.deepEqual(page2.data.items.map((item) => item.id), [pMidRe.id, pExpensiveRe.id])

        // 2. Price descending sort puts 1200 before 950 and 550 BEFORE pagination
        const descRes = await request(`/api/v1/products?search=${tagToken}&company=Royal%20Enfield&model=classic-350&sort=price-desc&page=1&limit=2`)
        assert.equal(descRes.status, 200)
        const descData = await descRes.json()
        assert.deepEqual(descData.data.items.map((item) => item.id), [pExpensiveRe.id, pMidRe.id])

        // 3. Numeric minPrice / maxPrice range (including decimals) filters BEFORE pagination
        const rangeRes = await request(`/api/v1/products?search=${tagToken}&company=royal-enfield&model=Classic%20350&minPrice=549.5&maxPrice=950.5&sort=price-asc&page=1&limit=10`)
        assert.equal(rangeRes.status, 200)
        const rangeData = await rangeRes.json()
        assert.deepEqual(rangeData.data.items.map((item) => item.id), [pUniversal.id, pMidRe.id])

        // 4. inStock=true vs inStock=false filters accurately
        const inStockRes = await request(`/api/v1/products?search=${tagToken}&company=royal-enfield&model=Classic%20350&inStock=true`)
        const inStockIds = (await inStockRes.json()).data.items.map((item) => item.id)
        assert.equal(inStockIds.includes(pCheapReZeroStock.id), false)

        const outStockRes = await request(`/api/v1/products?search=${tagToken}&company=royal-enfield&model=Classic%20350&inStock=false`)
        const outStockIds = (await outStockRes.json()).data.items.map((item) => item.id)
        assert.deepEqual(outStockIds, [pCheapReZeroStock.id])

        // 5. Stored compatibility metadata & rupee formatting helpers never fabricate direct-fit claims
        assert.equal(getNumericPrice('₹1,250.50'), 1250.5)
        assert.equal(formatRupees(950), '₹950')
        const withoutFitment = formatProductRecord({ id: 'x1', name: 'Sensor', price: '1200', stock: 2, fitmentType: 'VEHICLE_SPECIFIC', fitments: [], compatibleBikes: [] })
        assert.equal(withoutFitment.numericPrice, 1200)
        assert.equal(withoutFitment.price, '₹1,200')
        assert.equal(getStoredCompatibilityText(withoutFitment), '')
        assert.equal(getStoredCompatibilityText({ fitmentType: 'UNIVERSAL' }), 'Universal Fit')
    } finally {
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('cart rejects out-of-stock and over-stock requests with clear messages without mutating persisted cart', async () => {
    const adminHeaders = await verifiedAdminHeaders()

    const rider = await customerSession('cart-stock-rider@example.com')
    const riderHeaders = { authorization: `Bearer ${rider.accessToken}` }

    const createdIds = []
    const createStockProduct = async (name, stock) => {
        const res = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ name, brand: 'MotoDC', category: 'Accessories', price: 499, stock, status: 'ACTIVE' }),
        })
        assert.equal(res.status, 201)
        const item = (await res.json()).data
        createdIds.push(item.id)
        return item
    }

    try {
        const zeroStockProd = await createStockProduct('Out Of Stock Brake Lever', 0)
        const limitedStockProd = await createStockProduct('Limited Fork Seal', 2)

        // Adding out-of-stock item returns clear 409 error and leaves cart empty
        const zeroRes = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: riderHeaders,
            body: JSON.stringify({ productId: zeroStockProd.id, quantity: 1 }),
        })
        assert.equal(zeroRes.status, 409)
        const zeroPayload = await zeroRes.json()
        assert.equal(zeroPayload.error.code, 'INSUFFICIENT_STOCK')
        assert.match(zeroPayload.error.message, /Out Of Stock Brake Lever.*out of stock/i)

        // Adding within stock succeeds
        const okRes = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: riderHeaders,
            body: JSON.stringify({ productId: limitedStockProd.id, quantity: 2 }),
        })
        assert.equal(okRes.status, 201)
        assert.equal((await okRes.json()).data.items[0].quantity, 2)

        // Exceeding stock via POST fails cleanly with available stock count, preserving quantity 2
        const overAddRes = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: riderHeaders,
            body: JSON.stringify({ productId: limitedStockProd.id, quantity: 3 }),
        })
        assert.equal(overAddRes.status, 409)
        const overAddPayload = await overAddRes.json()
        assert.equal(overAddPayload.error.code, 'INSUFFICIENT_STOCK')
        assert.match(overAddPayload.error.message, /Only 2 units? of Limited Fork Seal available in stock/i)

        // Exceeding stock via PATCH update fails cleanly and leaves persisted cart at quantity 2
        const overPatchRes = await request(`/api/v1/cart/items/${limitedStockProd.id}`, {
            method: 'PATCH',
            headers: riderHeaders,
            body: JSON.stringify({ quantity: 5 }),
        })
        assert.equal(overPatchRes.status, 409)

        const cartAfter = await request('/api/v1/cart', { headers: riderHeaders })
        const cartData = (await cartAfter.json()).data
        assert.equal(cartData.items.length, 1)
        assert.equal(cartData.items[0].quantity, 2)
    } finally {
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('customer email OTP verifies via Nodemailer transport, enforces latest code, handles delivery failure/retry, and reports SMS unconfigured', async () => {
    clearCapturedTestEmails()

    // 1. Capabilities endpoint reports SMS disabled cleanly when unconfigured
    const capRes = await request('/api/v1/auth/otp/capabilities')
    assert.equal(capRes.status, 200)
    const capJson = await capRes.json()
    assert.equal(capJson.data.email, true)
    assert.equal(capJson.data.sms, false)

    // 2. Nodemailer rejection & SMTP connection failure return 503 and purge undelivered challenges cleanly
    const rawEmail = '  Customer.Smtp@Example.COM '
    const normalizedEmail = 'customer.smtp@example.com'
    const sentMessages = []
    let smtpBehavior = 'throw'

    setTestSmtpTransport({
        async sendMail(mail) {
            sentMessages.push(mail)
            if (smtpBehavior === 'throw') {
                const err = new Error('SMTP connection refused')
                err.code = 'ECONNREFUSED'
                throw err
            }
            if (smtpBehavior === 'reject_recipient') {
                return { messageId: 'rejected-msg-1', accepted: [], rejected: [mail.to] }
            }
            return { messageId: `accepted-${sentMessages.length}`, accepted: [mail.to], rejected: [] }
        },
    })

    try {
        // 2a. Connection error returns 503 and reveals no code
        const failConn = await request('/api/v1/auth/email-otp/request', {
            method: 'POST',
            body: JSON.stringify({ email: rawEmail }),
        })
        assert.equal(failConn.status, 503)
        assert.equal((await failConn.json()).error.code, 'OTP_DELIVERY_FAILED')

        // 2b. Mail server recipient rejection also fails cleanly with 503
        smtpBehavior = 'reject_recipient'
        const failReject = await request('/api/v1/auth/email-otp/request', {
            method: 'POST',
            body: JSON.stringify({ email: rawEmail }),
        })
        assert.equal(failReject.status, 503)
        assert.equal((await failReject.json()).error.code, 'OTP_DELIVERY_FAILED')

        // 3. Retry after SMTP recovery delivers code1, then resend delivers code2 (latest code supersedes code1)
        smtpBehavior = 'accept'
        const ok1 = await request('/api/v1/auth/email-otp/request', {
            method: 'POST',
            body: JSON.stringify({ email: rawEmail }),
        })
        assert.equal(ok1.status, 200)
        const ok1Json = await ok1.json()
        assert.equal(ok1Json.data.email, normalizedEmail)
        assert.equal('debugCode' in ok1Json.data, false)
        const code1 = sentMessages.at(-1).text.match(/(\d{6})/)?.[1]
        assert.match(code1, /^\d{6}$/)

        const ok2 = await request('/api/v1/auth/email-otp/request', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail }),
        })
        assert.equal(ok2.status, 200)
        const code2 = sentMessages.at(-1).text.match(/(\d{6})/)?.[1]
        assert.match(code2, /^\d{6}$/)

        // 4. Older code1 and random wrong code fail without returning session tokens
        if (code1 !== code2) {
            const staleRes = await request('/api/v1/auth/email-otp/verify', {
                method: 'POST',
                body: JSON.stringify({ email: rawEmail, code: code1 }),
            })
            assert.equal(staleRes.status, 400)
            const staleJson = await staleRes.json()
            assert.equal(staleJson.error.code, 'INVALID_OTP')
            assert.equal('accessToken' in (staleJson.data || {}), false)
        }

        const wrongCode = code2 === '111111' ? '222222' : '111111'
        const badRes = await request('/api/v1/auth/email-otp/verify', {
            method: 'POST',
            body: JSON.stringify({ email: rawEmail, code: wrongCode }),
        })
        assert.equal(badRes.status, 400)
        assert.equal((await badRes.json()).error.code, 'INVALID_OTP')

        // 5. Latest code2 succeeds once for same normalized identity and creates session
        const verifyRes = await request('/api/v1/auth/email-otp/verify', {
            method: 'POST',
            body: JSON.stringify({ email: rawEmail, code: code2 }),
        })
        assert.equal(verifyRes.status, 200)
        const session = await verifyRes.json()
        assert.equal(session.data.user.email, normalizedEmail)
        assert.ok(session.data.accessToken)

        // 6. Reuse of code2 is rejected with clear OTP_EXPIRED error
        const reuseRes = await request('/api/v1/auth/email-otp/verify', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail, code: code2 }),
        })
        assert.equal(reuseRes.status, 400)
        assert.equal((await reuseRes.json()).error.code, 'OTP_EXPIRED')

        // 7. Expired latest code is rejected cleanly
        const ok3 = await request('/api/v1/auth/email-otp/request', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail }),
        })
        assert.equal(ok3.status, 200)
        const code3 = sentMessages.at(-1).text.match(/(\d{6})/)?.[1]
        await expireOtpChallengeForTest(normalizedEmail)
        const expiredRes = await request('/api/v1/auth/email-otp/verify', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail, code: code3 }),
        })
        assert.equal(expiredRes.status, 400)
        assert.equal((await expiredRes.json()).error.code, 'OTP_EXPIRED')
    } finally {
        clearCapturedTestEmails()
    }
})

test('Shop categories (Helmets, Tyres, Lighting, Engine Parts, Electrical Parts), attribute filters, search parsing, and fitment badges work accurately', async () => {
    const catsRes = await request('/api/v1/categories')
    assert.equal(catsRes.status, 200)
    const cats = (await catsRes.json()).data
    for (const expectedSlug of ['helmets', 'tyres', 'lighting', 'engine-parts', 'electrical']) {
        assert.ok(cats.some((c) => c.slug === expectedSlug), `Expected category ${expectedSlug} in /api/v1/categories`)
    }

    const headers = await verifiedAdminHeaders()

    const createdIds = []
    const createProd = async (body) => {
        const res = await request('/api/v1/admin/products', { method: 'POST', headers, body: JSON.stringify(body) })
        assert.equal(res.status, 201)
        const item = (await res.json()).data
        createdIds.push(item.id)
        return item
    }

    try {
        const helmetL = await createProd({
            name: 'Axor Apex Venom Helmet',
            brand: 'Axor',
            category: 'helmets',
            price: 4999,
            stock: 5,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
            attributes: { helmetSize: 'L', helmetType: 'Full Face' },
        })
        const helmetXL = await createProd({
            name: 'MT Thunder Modular Helmet',
            brand: 'MT Helmets',
            category: 'helmets',
            price: 6800,
            stock: 3,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
            attributes: { helmetSize: 'XL', helmetType: 'Modular' },
        })
        const tyre90 = await createProd({
            name: 'MRF Nylogrip Zapper-FS',
            brand: 'MRF',
            category: 'tyres',
            price: 1850,
            stock: 8,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
            attributes: { tyreSize: '90/90-17', tyrePosition: 'Front', tubeType: 'Tubeless' },
        })
        const tyre140 = await createProd({
            name: 'Apollo Alpha H1 Rear',
            brand: 'Apollo',
            category: 'tyres',
            price: 4200,
            stock: 4,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
            attributes: { tyreSize: '140/70-17', tyrePosition: 'Rear', tubeType: 'Tubeless' },
        })
        const lightUniv = await createProd({
            name: 'Maddog ScoutX LED Headlight Bulb',
            brand: 'Maddog',
            category: 'lighting',
            price: 2950,
            stock: 6,
            status: 'ACTIVE',
            fitmentType: 'UNIVERSAL',
            attributes: { lightType: 'Headlamp / LED Bulb' },
        })
        const engineShine = await createProd({
            name: 'NGK Iridium Spark Plug CR8E',
            brand: 'NGK',
            category: 'engine-parts',
            price: 690,
            stock: 10,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
            attributes: { partType: 'Spark Plug' },
        })
        const unknownPart = await createProd({
            name: 'Generic Sensor Assembly',
            brand: 'OEM',
            category: 'engine-parts',
            price: 1100,
            stock: 2,
            status: 'ACTIVE',
            fitmentType: 'VEHICLE_SPECIFIC',
            attributes: { partType: 'Oil Seal' },
        })

        const fit = await request('/api/v1/admin/fitment', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                productId: engineShine.id,
                brandName: 'Honda',
                modelName: 'Shine',
                yearFrom: 2020,
                yearTo: 2025,
                notes: 'OEM Spark Fit',
            }),
        })
        assert.equal(fit.status, 201)

        // 1. Helmets filter by exact size 'L' (must NOT match 'XL'), type, brand, price — no bike required
        const hRes = await request('/api/v1/products?category=helmets&helmetSize=L&helmetType=Full%20Face&productBrand=Axor&minPrice=4000&maxPrice=5500')
        assert.equal(hRes.status, 200)
        const hItems = (await hRes.json()).data.items
        assert.deepEqual(hItems.map((x) => x.id), [helmetL.id])
        assert.equal(hItems.some((x) => x.id === helmetXL.id), false)

        // 2. Tyres filter by tyre size 90/90-17, position Front, Tubeless + text search 90/90-17
        const tRes = await request('/api/v1/products?category=tyres&tyreSize=90/90-17&tyrePosition=Front&tubeType=Tubeless')
        assert.equal(tRes.status, 200)
        assert.deepEqual((await tRes.json()).data.items.map((x) => x.id), [tyre90.id])

        const searchTyreRes = await request('/api/v1/products?search=90/90-17')
        assert.equal(searchTyreRes.status, 200)
        const searchTyreIds = (await searchTyreRes.json()).data.items.map((x) => x.id)
        assert.equal(searchTyreIds.includes(tyre90.id), true)
        assert.equal(searchTyreIds.includes(tyre140.id), false)

        // 3. Lighting filter by lightType & universal fitmentMode + common search 'headlight'
        const lRes = await request('/api/v1/products?category=lighting&lightType=Headlamp&fitmentMode=universal')
        assert.equal(lRes.status, 200)
        assert.ok((await lRes.json()).data.items.some((x) => x.id === lightUniv.id))

        const parsedHeadlight = parseSearchQuery('headlight')
        assert.equal(parsedHeadlight.category, 'lighting')
        const parsedAirFilter = parseSearchQuery('air filter')
        assert.equal(parsedAirFilter.category, 'air-filters')
        const parsedTyre = parseSearchQuery('90/90-17')
        assert.equal(parsedTyre.tyreSize, '90/90-17')

        // 4. Engine Parts filter by partType, bike make/model/year
        const eRes = await request('/api/v1/products?category=engine-parts&partType=Spark%20Plug&company=honda&model=Shine&year=2023')
        assert.equal(eRes.status, 200)
        assert.deepEqual((await eRes.json()).data.items.map((x) => x.id), [engineShine.id])

        // 5. Compatible vs Universal vs Unspecified fitment badge distinction
        const fullEngine = await (await request(`/api/v1/products/${engineShine.id}`)).json()
        assert.equal(getFitmentBadge(fullEngine.data).status, 'compatible')
        assert.equal(getFitmentBadge(lightUniv).status, 'universal')
        assert.equal(getFitmentBadge(unknownPart).status, 'unknown')
        assert.equal(getFitmentBadge(unknownPart).label, 'Fitment Unconfirmed')
    } finally {
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('admin image upload enforces admin access & magic-byte validation, and price edits flow into server checkout totals', async () => {
    const customer = await customerSession('upload-blocker-customer@example.com')
    const custHeaders = { authorization: `Bearer ${customer.accessToken}` }

    const adminHeaders = await verifiedAdminHeaders()

    // 1x1 transparent PNG base64
    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
    const invalidBytes = `data:image/png;base64,${Buffer.from('not-a-real-image').toString('base64')}`

    let uploadedUrl = null
    let createdProdId = null

    try {
        // Signed-out & regular customer denied image upload
        assert.equal((await request('/api/v1/admin/upload', { method: 'POST', body: JSON.stringify({ dataBase64: validPng }) })).status, 401)
        assert.equal((await request('/api/v1/admin/upload', { method: 'POST', headers: custHeaders, body: JSON.stringify({ dataBase64: validPng }) })).status, 403)

        // Invalid magic bytes rejected
        const badUpload = await request('/api/v1/admin/upload', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ filename: 'fake.png', contentType: 'image/png', dataBase64: invalidBytes }),
        })
        assert.equal(badUpload.status, 400)
        assert.equal((await badUpload.json()).error.code, 'UNSUPPORTED_IMAGE')

        // Admin valid PNG upload succeeds and serves statically via /uploads
        const okUpload = await request('/api/v1/admin/upload', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ filename: 'test-helmet.png', contentType: 'image/png', dataBase64: validPng }),
        })
        assert.equal(okUpload.status, 201)
        uploadedUrl = (await okUpload.json()).data.url
        assert.match(uploadedUrl, /^\/uploads\/products\/prod-.*\.png$/)
        const staticRes = await fetch(`${baseUrl}${uploadedUrl}`)
        assert.equal(staticRes.status, 200)

        // Admin creates product with uploaded image, updates its price, and checkout uses authoritative updated price
        const createRes = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Dynamic Price Helmet',
                brand: 'Axor',
                category: 'helmets',
                price: 3000,
                stock: 5,
                status: 'ACTIVE',
                fitmentType: 'UNIVERSAL',
                image: uploadedUrl,
                attributes: { helmetSize: 'M', helmetType: 'Full Face' },
            }),
        })
        assert.equal(createRes.status, 201)
        createdProdId = (await createRes.json()).data.id

        const updateRes = await request(`/api/v1/admin/products/${createdProdId}`, {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ price: 3600 }),
        })
        assert.equal(updateRes.status, 200)

        const addCart = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: createdProdId, quantity: 1 }),
        })
        assert.equal(addCart.status, 201)

        const orderRes = await request('/api/v1/orders', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ subtotal: 100, total: 100 }),
        })
        assert.equal(orderRes.status, 201)
        const order = (await orderRes.json()).data
        assert.equal(order.subtotal, 3600)
        assert.equal(order.items[0].unitPrice, 3600)
    } finally {
        if (createdProdId) {
            const idx = products.findIndex((item) => item.id === createdProdId)
            if (idx >= 0) products.splice(idx, 1)
        }
        if (uploadedUrl) {
            const diskPath = path.resolve(process.cwd(), uploadedUrl.replace(/^\//, ''))
            const backendDiskPath = path.resolve(process.cwd(), 'uploads', uploadedUrl.replace(/^\/uploads\//, ''))
            for (const candidate of [diskPath, backendDiskPath]) {
                if (fs.existsSync(candidate)) fs.unlinkSync(candidate)
            }
        }
    }
})

test('catalog search ranks exact names, SKUs, tyre sizes, and aliases before pagination', async () => {
    const adminHeaders = await verifiedAdminHeaders()

    const createdIds = []
    try {
        const fixtures = [
            {
                name: 'Exhaust Shield With Description',
                brand: 'Moto DC',
                sku: 'DESC-AF-01',
                category: 'exhaust',
                price: 900,
                stock: 5,
                fitmentType: 'UNIVERSAL',
                description: 'Works well after installing a BMC Air Filter on street bikes',
            },
            {
                name: 'BMC High-Flow Cleaner Element',
                brand: 'BMC',
                sku: 'MDC-AF-HUNTER',
                category: 'air-filters',
                price: 1850,
                stock: 4,
                fitmentType: 'VEHICLE_SPECIFIC',
                compatibleBikes: [{ company: 'Royal Enfield', model: 'Hunter 350', yearFrom: 2022, yearTo: 2026 }],
            },
            {
                name: 'Air Filter',
                brand: 'Royal Enfield',
                sku: 'RE-AF-EXACT',
                category: 'engine-parts',
                price: 450,
                stock: 8,
                fitmentType: 'VEHICLE_SPECIFIC',
                compatibleBikes: [{ company: 'Royal Enfield', model: 'Hunter 350', yearFrom: 2022, yearTo: 2026 }],
            },
            {
                name: 'MRF Nylogrip Zapper 90/90-17 Front',
                brand: 'MRF',
                sku: 'TYRE-909017',
                category: 'tyres',
                price: 2150,
                stock: 6,
                fitmentType: 'UNIVERSAL',
                attributes: { tyreSize: '90/90-17', tyrePosition: 'Front', tubeType: 'Tubeless' },
            },
            {
                name: 'Sport Radial 190/90-17 Rear',
                brand: 'MRF',
                sku: 'TYRE-1909017',
                category: 'tyres',
                price: 4990,
                stock: 2,
                fitmentType: 'UNIVERSAL',
                attributes: { tyreSize: '190/90-17', tyrePosition: 'Rear', tubeType: 'Tubeless' },
            },
        ]

        for (const payload of fixtures) {
            const res = await request('/api/v1/admin/products', {
                method: 'POST',
                headers: adminHeaders,
                body: JSON.stringify(payload),
            })
            assert.equal(res.status, 201)
            createdIds.push((await res.json()).data.id)
        }

        // Exact product name "Air Filter" ranks #1 even when limit=1 for Hunter 350
        const exactRes = await request('/api/v1/products?company=royal-enfield&model=Hunter%20350&search=air%20filter&limit=1')
        assert.equal(exactRes.status, 200)
        const exactJson = await exactRes.json()
        assert.equal(exactJson.data.items.length, 1)
        assert.equal(exactJson.data.items[0].name, 'Air Filter')
        assert.ok(exactJson.data.total >= 2)

        // Exact SKU search ranks the SKU holder #1
        const skuRes = await request('/api/v1/products?search=MDC-AF-HUNTER')
        assert.equal(skuRes.status, 200)
        const skuJson = await skuRes.json()
        assert.equal(skuJson.data.items[0].sku, 'MDC-AF-HUNTER')

        // Tyre size boundary match: 90/90-17 matches MRF 90/90-17 and does not falsely match 190/90-17
        const tyreRes = await request('/api/v1/products?category=tyres&tyreSize=90%2F90-17&search=90%2F90-17')
        assert.equal(tyreRes.status, 200)
        const tyreJson = await tyreRes.json()
        assert.equal(tyreJson.data.items.length, 1)
        assert.equal(tyreJson.data.items[0].sku, 'TYRE-909017')
    } finally {
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('product variants require selection, reject out-of-stock options, use variant price at checkout, and restore variant stock on cancel', async () => {
    const cust = await customerSession('variant-rider@example.com')
    const custHeaders = { authorization: `Bearer ${cust.accessToken}` }

    const adminHeaders = await verifiedAdminHeaders()

    let helmetId = null
    let tyreId = null
    try {
        const helmetCreate = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Apex Carbon ECE Helmet',
                brand: 'Axor',
                category: 'helmets',
                price: 3200,
                stock: 3,
                fitmentType: 'UNIVERSAL',
                attributes: { helmetType: 'Full Face', sizes: ['M', 'L'] },
                variants: [
                    { optionName: 'Size', label: 'M', sku: 'APEX-H-M', price: 3200, stock: 3, attributes: { helmetSize: 'M' } },
                    { optionName: 'Size', label: 'L', sku: 'APEX-H-L', price: 3500, stock: 0, attributes: { helmetSize: 'L' } },
                ],
            }),
        })
        assert.equal(helmetCreate.status, 201)
        const helmet = (await helmetCreate.json()).data
        helmetId = helmet.id

        // UI CTA & fitment label helper checks
        assert.equal(hasMultipleVariants(helmet), true)
        assert.equal(getProductCtaLabel(helmet), 'Select options')
        assert.equal(getFitmentBadge({ fitmentType: 'UNIVERSAL' }).label, 'Universal Fit')
        assert.equal(getFitmentBadge({ fitmentType: 'VEHICLE_SPECIFIC', compatibleBikes: [] }).label, 'Fitment Unconfirmed')
        assert.match(
            getFitmentBadge(
                { fitmentType: 'VEHICLE_SPECIFIC', compatibleBikes: [{ company: 'Royal Enfield', model: 'Hunter 350' }] },
                { company: 'Royal Enfield', model: 'Hunter 350' }
            ).label,
            /Confirmed Fit/
        )

        const singleTyreCreate = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Commuter 90/90-17 Tubeless Tyre',
                brand: 'CEAT',
                category: 'tyres',
                price: 2100,
                stock: 4,
                fitmentType: 'UNIVERSAL',
                attributes: { tyreSize: '90/90-17', tubeType: 'Tubeless' },
                variants: [
                    { optionName: 'Tyre Size', label: '90/90-17', sku: 'CEAT-90', price: 2100, stock: 4, attributes: { tyreSize: '90/90-17' } },
                ],
            }),
        })
        assert.equal(singleTyreCreate.status, 201)
        const singleTyre = (await singleTyreCreate.json()).data
        tyreId = singleTyre.id
        assert.equal(getProductCtaLabel(singleTyre), 'Add to cart')

        // Filter helmets by M while a bike is selected still finds the helmet
        const filterM = await request('/api/v1/products?category=helmets&helmetSize=M&search=Apex%20Carbon')
        assert.equal(filterM.status, 200)
        assert.equal((await filterM.json()).data.items[0].id, helmetId)

        // Multi-variant add WITHOUT variantId must be rejected
        const missingVar = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: helmetId, quantity: 1 }),
        })
        assert.equal(missingVar.status, 400)
        assert.equal((await missingVar.json()).error.code, 'VARIANT_REQUIRED')

        // Out-of-stock variant L must be rejected
        const varL = helmet.variants.find((v) => v.label === 'L')
        const oosVar = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: helmetId, variantId: varL.id, quantity: 1 }),
        })
        assert.equal(oosVar.status, 409)
        assert.equal((await oosVar.json()).error.code, 'INSUFFICIENT_STOCK')

        // Single-variant add auto-resolves its single variant
        const singleAdd = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: tyreId, quantity: 1 }),
        })
        assert.equal(singleAdd.status, 201)

        // Multi-variant Helmet M add succeeds, checkout deducts variant M stock and persists variantLabel
        const varM = helmet.variants.find((v) => v.label === 'M')
        const okAdd = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: helmetId, variantId: varM.id, quantity: 2 }),
        })
        assert.equal(okAdd.status, 201)

        const orderRes = await request('/api/v1/orders', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ shippingName: 'Variant Tester' }),
        })
        assert.equal(orderRes.status, 201)
        const order = (await orderRes.json()).data
        assert.equal(order.subtotal, 2100 + 3200 * 2)
        const helmetLine = order.items.find((i) => i.productId === helmetId)
        assert.equal(helmetLine.variantId, varM.id)
        assert.equal(helmetLine.variantLabel, 'M')

        const afterOrderProduct = await (await request(`/api/v1/products/${helmetId}`)).json()
        assert.equal(afterOrderProduct.data.variants.find((v) => v.label === 'M').stock, 1)

        // Cancel restores variant stock back to 3
        const cancelRes = await request(`/api/v1/orders/${order.id}/cancel`, {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({}),
        })
        assert.equal(cancelRes.status, 200)
        const restoredProduct = await (await request(`/api/v1/products/${helmetId}`)).json()
        assert.equal(restoredProduct.data.variants.find((v) => v.label === 'M').stock, 3)
    } finally {
        for (const id of [helmetId, tyreId].filter(Boolean)) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('combined hosting allows same-origin requests, blocks untrusted origins with 403, and exposes SPA-compatible CSP', async () => {
    const prevEnv = env.NODE_ENV
    env.NODE_ENV = 'production'
    try {
        const localOrigin = `http://localhost:${server.address().port}`
        const sameOriginRes = await request('/api/v1/products', {
            headers: {
                Origin: localOrigin,
            },
        })
        assert.equal(sameOriginRes.status, 200)
        assert.equal(sameOriginRes.headers.get('access-control-allow-origin'), localOrigin)

        // Reverse-proxied HTTPS combined domain (e.g. Render) also matches Origin automatically
        const proxiedOriginRes = await request('/api/v1/products', {
            headers: {
                'X-Forwarded-Host': 'shop.motodc.example',
                'X-Forwarded-Proto': 'https',
                Origin: 'https://shop.motodc.example',
            },
        })
        assert.equal(proxiedOriginRes.status, 200)
        assert.equal(proxiedOriginRes.headers.get('access-control-allow-origin'), 'https://shop.motodc.example')

        const csp = sameOriginRes.headers.get('content-security-policy') || ''
        assert.match(csp, /https:\/\/checkout\.razorpay\.com/)
        assert.match(csp, /https:\/\/fonts\.googleapis\.com/)
        assert.equal(/upgrade-insecure-requests/i.test(csp), false)

        const blockedRes = await request('/api/v1/products', {
            headers: {
                Origin: 'https://untrusted.example.com',
            },
        })
        assert.equal(blockedRes.status, 403)
        assert.equal((await blockedRes.json()).error.code, 'CORS_BLOCKED')
    } finally {
        env.NODE_ENV = prevEnv
    }
})

test('admin inventory adjustment updates variant stock and summed product stock cleanly', async () => {
    const adminHeaders = await verifiedAdminHeaders()

    const createdIds = []
    try {
        // Single-variant product auto-resolves its active variant
        const singleRes = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Inv Single Variant Shield',
                brand: 'Moto DC',
                category: 'accessories',
                price: 990,
                stock: 5,
                fitmentType: 'UNIVERSAL',
                variants: [{ optionName: 'Finish', label: 'Matte Black', sku: 'INV-SHD-BLK', price: 990, stock: 5 }],
            }),
        })
        assert.equal(singleRes.status, 201)
        const singleProd = (await singleRes.json()).data
        createdIds.push(singleProd.id)

        const singleAdj = await request('/api/v1/admin/inventory/adjust', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ productId: singleProd.id, delta: 2, reason: 'RESTOCK' }),
        })
        assert.equal(singleAdj.status, 200)
        const singleAdjData = (await singleAdj.json()).data
        assert.equal(singleAdjData.product.stock, 7)
        assert.equal(singleAdjData.product.variants[0].stock, 7)

        // Multi-variant product requires variantId and sums active variant stock
        const multiRes = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Inv Multi Helmet',
                brand: 'Axor',
                category: 'helmets',
                price: 3000,
                stock: 5,
                fitmentType: 'UNIVERSAL',
                variants: [
                    { optionName: 'Size', label: 'M', sku: 'INV-HLM-M', price: 3000, stock: 2 },
                    { optionName: 'Size', label: 'L', sku: 'INV-HLM-L', price: 3200, stock: 3 },
                ],
            }),
        })
        assert.equal(multiRes.status, 201)
        const multiProd = (await multiRes.json()).data
        createdIds.push(multiProd.id)

        const missingVarAdj = await request('/api/v1/admin/inventory/adjust', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ productId: multiProd.id, newStock: 10 }),
        })
        assert.equal(missingVarAdj.status, 400)
        assert.equal((await missingVarAdj.json()).error.code, 'VARIANT_REQUIRED')

        const varM = multiProd.variants.find((v) => v.label === 'M')
        const varAdj = await request('/api/v1/admin/inventory/adjust', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ productId: multiProd.id, variantId: varM.id, newStock: 8 }),
        })
        assert.equal(varAdj.status, 200)
        const varAdjData = (await varAdj.json()).data
        assert.equal(varAdjData.product.variants.find((v) => v.label === 'M').stock, 8)
        assert.equal(varAdjData.product.stock, 11) // 8 (M) + 3 (L)
    } finally {
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test('homepage hero banners allow admin image-only replacement with strict RBAC and server validation', async () => {
    const cust = await customerSession('hero-banner-cust@example.com')
    const custHeaders = { authorization: `Bearer ${cust.accessToken}` }

    const adminHeaders = await verifiedAdminHeaders()

    const uploadedDiskFiles = []
    try {
        // 1. Public default slides check + no-store cache headers
        const initRes = await request('/api/v1/hero-banners')
        assert.equal(initRes.status, 200)
        assert.match(initRes.headers.get('cache-control') || '', /no-store/i)
        const initSlides = (await initRes.json()).data.slides
        assert.equal(initSlides.length, 3)
        assert.equal(initSlides[0].id, 'slide-touring')
        assert.equal(initSlides[0].image, '/luxury_touring.jpg')
        assert.equal(initSlides[1].image, '/luxury_armor.jpg')
        assert.equal(initSlides[2].image, '/luxury_superbike.jpg')

        // 2. Non-admin access denial (401 signed out, 403 customer)
        assert.equal((await request('/api/v1/admin/hero-banners')).status, 401)
        assert.equal((await request('/api/v1/admin/hero-banners', { headers: custHeaders })).status, 403)
        assert.equal((await request('/api/v1/admin/hero-banners/slide-touring', {
            method: 'PUT',
            headers: custHeaders,
            body: JSON.stringify({ image: '/luxury_armor.jpg' }),
        })).status, 403)

        // 3. Invalid image upload (non-image magic bytes & >4MB payload) leaves current banner intact
        const badUpload = await request('/api/v1/admin/upload', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                filename: 'not-an-image.png',
                contentType: 'image/png',
                scope: 'hero-banner',
                dataBase64: `data:image/png;base64,${Buffer.from('not a real png file').toString('base64')}`,
            }),
        })
        assert.equal(badUpload.status, 400)
        assert.equal((await badUpload.json()).error.code, 'UNSUPPORTED_IMAGE')

        const bigUpload = await request('/api/v1/admin/upload', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                filename: 'too-big.png',
                contentType: 'image/png',
                scope: 'hero-banner',
                dataBase64: `data:image/png;base64,${Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(4 * 1024 * 1024 + 32)]).toString('base64')}`,
            }),
        })
        assert.equal(bigUpload.status, 400)
        assert.equal((await bigUpload.json()).error.code, 'INVALID_IMAGE_SIZE')

        // Invalid PUT URL must not overwrite default banner
        const badPut = await request('/api/v1/admin/hero-banners/slide-touring', {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ image: 'javascript:alert(1)' }),
        })
        assert.equal(badPut.status, 400)

        // 4. Valid hero-banner upload + single slide update preserves other slides & metadata
        const validPng = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64'
        )
        const uploadRes = await request('/api/v1/admin/upload', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                filename: 'highway-hero.png',
                contentType: 'image/png',
                scope: 'hero-banner',
                dataBase64: `data:image/png;base64,${validPng.toString('base64')}`,
            }),
        })
        assert.equal(uploadRes.status, 201)
        const uploadedUrl = (await uploadRes.json()).data.url
        assert.match(uploadedUrl, /^\/uploads\/banners\/banner-.*\.png$/)
        const diskPath = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..', uploadedUrl.replace(/^\//, ''))
        uploadedDiskFiles.push(diskPath)

        const saveRes = await request('/api/v1/admin/hero-banners/slide-touring', {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ image: uploadedUrl }),
        })
        assert.equal(saveRes.status, 200)
        const saveData = (await saveRes.json()).data
        assert.equal(saveData.slide.isCustom, true)

        // Verify public endpoint reflects cache-busted replacement ONLY on slide-touring
        const afterRes = await request('/api/v1/hero-banners')
        assert.equal(afterRes.status, 200)
        const afterSlides = (await afterRes.json()).data.slides
        assert.equal(afterSlides.length, 3)
        assert.ok(afterSlides[0].image.startsWith(`${uploadedUrl}?v=`))
        assert.equal(afterSlides[0].title, 'BUILT FOR THE')
        assert.equal(afterSlides[0].titleAccent, 'OPEN HIGHWAY.')
        assert.equal(afterSlides[0].primaryCta, 'Shop Best Sellers')
        assert.equal(afterSlides[1].image, '/luxury_armor.jpg')
        assert.equal(afterSlides[1].isCustom, false)
        assert.equal(afterSlides[2].image, '/luxury_superbike.jpg')
        assert.equal(afterSlides[2].isCustom, false)

        // 5. Reset single slide cleans override and deletes orphaned banner file
        const resetRes = await request('/api/v1/admin/hero-banners/slide-touring', {
            method: 'DELETE',
            headers: adminHeaders,
        })
        assert.equal(resetRes.status, 200)
        const finalSlides = (await (await request('/api/v1/hero-banners')).json()).data.slides
        assert.equal(finalSlides[0].image, '/luxury_touring.jpg')
        assert.equal(finalSlides[0].isCustom, false)
        assert.equal(fs.existsSync(diskPath), false)
    } finally {
        await request('/api/v1/admin/hero-banners/slide-touring', {
            method: 'DELETE',
            headers: adminHeaders,
        }).catch(() => {})
        for (const p of uploadedDiskFiles) {
            if (fs.existsSync(p)) {
                try { fs.unlinkSync(p) } catch {}
            }
        }
    }
})

test('admin coupons, store settings taxRatePercent, order status filtering, and refund variant stock recovery work together', async () => {
    const adminHeaders = await verifiedAdminHeaders()

    const cust = await customerSession('ops-coupon-cust@example.com')
    const custHeaders = { authorization: `Bearer ${cust.accessToken}` }
    const createdIds = []
    const prevGeneral = { ...(storeSettings.get('general') || {}) }

    try {
        // 1. Admin creates product with variant stock + percentage coupon + store tax setting
        const prodRes = await request('/api/v1/admin/products', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                name: 'Regression Test Sprocket',
                brand: 'DID',
                category: 'chain-sprocket',
                price: 2000,
                stock: 5,
                status: 'ACTIVE',
                fitmentType: 'UNIVERSAL',
                variants: [{ optionName: 'Pitch', label: '520', sku: `REG-SPR-${Date.now()}`, price: 2000, stock: 5 }],
            }),
        })
        assert.equal(prodRes.status, 201)
        const prod = (await prodRes.json()).data
        createdIds.push(prod.id)
        const varId = prod.variants[0].id

        const cpnRes = await request('/api/v1/admin/coupons', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ code: 'RIDE10', discountType: 'PERCENT', discountValue: 10 }),
        })
        assert.equal(cpnRes.status, 201)

        const setRes = await request('/api/v1/admin/settings', {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ freeShippingThreshold: 1500, shippingFee: 100, taxRatePercent: 10 }),
        })
        assert.equal(setRes.status, 200)

        // 2. Customer adds variant to cart and places order with coupon
        const addCart = await request('/api/v1/cart/items', {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ productId: prod.id, variantId: varId, quantity: 2 }),
        })
        assert.equal(addCart.status, 201)

        const chk = await request('/api/v1/orders', {
            method: 'POST',
            headers: { ...custHeaders, 'idempotency-key': 'reg-test-order-key-1' },
            body: JSON.stringify({ couponCode: 'RIDE10', shippingName: 'Tester', shippingCity: 'Coimbatore' }),
        })
        assert.equal(chk.status, 201)
        const order = (await chk.json()).data
        // 2 * 2000 = 4000 subtotal; 10% coupon = 400; net = 3600 (>= 1500 free shipping); 10% tax = 360; total = 3960
        assert.equal(order.status, 'PAYMENT_PENDING')
        assert.equal(order.subtotal, 4000)
        assert.equal(order.discount, 400)
        assert.equal(order.tax, 360)
        assert.equal(order.shipping, 0)
        assert.equal(order.total, 3960)

        // Variant stock decremented from 5 -> 3
        const prodAfterOrder = (await (await request(`/api/v1/products/${prod.id}`)).json()).data
        assert.equal(prodAfterOrder.variants[0].stock, 3)

        // 3. Filter admin orders by PAYMENT_PENDING cleanly
        const filtPending = await request('/api/v1/admin/orders?status=PAYMENT_PENDING', { headers: adminHeaders })
        assert.equal(filtPending.status, 200)
        assert.ok((await filtPending.json()).data.items.some((o) => o.id === order.id))

        // 4. Confirm via COD, advance status, then admin refund restores variant stock cleanly (3 -> 5)
        const payCod = await request(`/api/v1/orders/${order.id}/pay`, {
            method: 'POST',
            headers: custHeaders,
            body: JSON.stringify({ method: 'COD' }),
        })
        assert.equal(payCod.status, 200)
        assert.equal((await payCod.json()).data.order.status, 'CONFIRMED')

        const shipRes = await request(`/api/v1/admin/orders/${order.id}/status`, {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'SHIPPED', carrier: 'BlueDart', trackingNumber: 'BD-9988' }),
        })
        assert.equal(shipRes.status, 200)

        const refRes = await request(`/api/v1/admin/orders/${order.id}/refund`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ reason: 'Regression test restore' }),
        })
        assert.equal(refRes.status, 200)
        assert.equal((await refRes.json()).data.status, 'REFUNDED')

        const prodAfterRefund = (await (await request(`/api/v1/products/${prod.id}`)).json()).data
        assert.equal(prodAfterRefund.variants[0].stock, 5)
        assert.equal(prodAfterRefund.stock, 5)
    } finally {
        coupons.delete('RIDE10')
        storeSettings.set('general', prevGeneral)
        for (const id of createdIds) {
            const idx = products.findIndex((item) => item.id === id)
            if (idx >= 0) products.splice(idx, 1)
        }
    }
})

test.after(() => server.close())


test('admin cancellation restores stock once and closes the COD payment', async () => {
    const admin = await verifiedAdminHeaders()
    const session = await customerSession('cancel-once@example.com')
    const headers = { authorization: 'Bearer ' + session.accessToken }
    const product = products.find(p => p.id === 'prod-led-indicators')
    const before = product.stock
    const post = async (path, data) => request('/api/v1/' + path, {
        method: 'POST', headers, body: JSON.stringify(data),
    })
    const address = (await (await post('addresses', {
        name: 'Test Rider', line1: 'Example Road', phone: '9000000000', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600001',
    })).json()).data
    await post('cart/items', { productId: product.id, quantity: 1 })
    const details = { addressId: address.id }
    const preview = (await (await post('orders/preview', details)).json()).data
    const order = (await (await post('orders', { ...details, quote: preview.quote, method: 'COD', idempotencyKey: crypto.randomUUID() })).json()).data
    const update = (status, auth = admin) => request('/api/v1/admin/orders/' + order.id + '/status', {
        method: 'PUT', headers: auth, body: JSON.stringify({ status }),
    })
    assert.equal(product.stock, before - 1)
    assert.equal((await update('CANCELLED', headers)).status, 403)
    assert.equal((await update('REFUNDED')).status, 409)
    const cancelled = await update('CANCELLED')
    assert.equal(cancelled.status, 200)
    assert.equal((await cancelled.json()).data.payment.status, 'CANCELLED')
    assert.equal((await update('CANCELLED')).status, 409)
    assert.equal((await update('SHIPPED')).status, 409)
    assert.equal(product.stock, before)
})
