import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { app } from '../src/app.js'
import { addresses, products, refreshTokens, users } from '../src/data/store.js'
import { env } from '../src/config/environment.js'

const server = app.listen(0)
const baseUrl = `http://localhost:${server.address().port}`

const request = (path, options = {}) => fetch(`${baseUrl}${path}`, { ...options, headers: { 'content-type': 'application/json', ...options.headers } })
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex')

async function customerSession(email) {
    const response = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Test Customer', email, password: 'SecurePass1' }) })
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
    const verify = await request('/api/v1/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone: '+919876543210', code: otpPayload.data.debugCode }) })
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
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: otpPayload.data.debugCode }) })
    const session = await verify.json()
    assert.equal(verify.status, 200)
    assert.equal(session.data.user.email, email)
    assert.ok(session.data.accessToken)
})

test('registration creates a customer and never exposes passwordHash', async () => {
    const response = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: '  Arun Rider  ', email: '  Register-Test@Example.com ', password: 'SecurePass1' }) })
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
    const first = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Duplicate One', email: 'duplicate-test@example.com', password: 'SecurePass1' }) })
    assert.equal(first.status, 201)
    const duplicate = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Duplicate Two', email: ' DUPLICATE-TEST@example.com ', password: 'SecurePass1' }) })
    assert.equal(duplicate.status, 409)
    assert.equal((await duplicate.json()).error.code, 'ACCOUNT_EXISTS')
})

test('registration rejects invalid email, invalid password, missing fields, and admin role injection', async () => {
    const invalidEmail = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Rider', email: 'not-an-email', password: 'SecurePass1' }) })
    assert.equal(invalidEmail.status, 400)
    const invalidPassword = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Rider', email: 'invalid-password@example.com', password: 'weakpass' }) })
    assert.equal(invalidPassword.status, 400)
    const missingName = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ email: 'missing-name@example.com', password: 'SecurePass1' }) })
    assert.equal(missingName.status, 400)
    const injectedRole = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Attempted Admin', email: 'attempted-admin@example.com', password: 'SecurePass1', role: 'ADMIN' }) })
    const injectedPayload = await injectedRole.json()
    assert.equal(injectedRole.status, 201)
    assert.equal(injectedPayload.data.user.role, 'CUSTOMER')
})

test('customer login accepts correct credentials and returns a safe customer session', async () => {
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Login Customer', email: 'login-customer@example.com', password: 'SecurePass1' }) })
    assert.equal(register.status, 201)
    const response = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: ' LOGIN-CUSTOMER@example.com ', password: 'SecurePass1' }) })
    const payload = await response.json()
    assert.equal(response.status, 200)
    assert.equal(payload.data.user.role, 'CUSTOMER')
    assert.equal('passwordHash' in payload.data.user, false)
    assert.ok(payload.data.accessToken)
    assert.ok(payload.data.refreshToken)
})

test('admin login returns the admin role for a server-provisioned admin', async () => {
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Provisioned Admin', email: 'provisioned-admin@example.com', password: 'SecurePass1' }) })
    assert.equal(register.status, 201)
    users.get('email:provisioned-admin@example.com').role = 'ADMIN'
    const response = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'provisioned-admin@example.com', password: 'SecurePass1' }) })
    const payload = await response.json()
    assert.equal(response.status, 200)
    assert.equal(payload.data.user.role, 'ADMIN')
    assert.equal('passwordHash' in payload.data.user, false)
})

test('login rejects incorrect passwords, nonexistent accounts, and invalid input safely', async () => {
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Login Failure', email: 'login-failure@example.com', password: 'SecurePass1' }) })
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
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Refresh Rider', email: 'refresh-rider@example.com', password: 'SecurePass1' }) })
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
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Logout Rider', email: 'logout-rider@example.com', password: 'SecurePass1' }) })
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
    const register = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Expired Rider', email: 'expired-rider@example.com', password: 'SecurePass1' }) })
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

    const admin = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Role Admin', email: 'role-admin@example.com', password: 'SecurePass1' }) })
    assert.equal(admin.status, 201)
    const adminSession = (await admin.json()).data
    users.get('email:role-admin@example.com').role = 'ADMIN'
    const adminLogin = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'role-admin@example.com', password: 'SecurePass1' }) })
    const adminHeaders = { authorization: `Bearer ${(await adminLogin.json()).data.accessToken}` }
    const adminApi = await request('/api/v1/admin/dashboard', { headers: adminHeaders })
    assert.equal(adminApi.status, 200)

    const modifiedClientRole = await request('/api/v1/admin/dashboard', { headers: { ...customerHeaders, 'x-user-role': 'ADMIN' } })
    assert.equal(modifiedClientRole.status, 403)
    assert.ok(adminSession.accessToken)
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
    const requestOtp = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email: 'customer-admin-test@example.com' }) })
    const otpPayload = await requestOtp.json()
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email: 'customer-admin-test@example.com', code: otpPayload.data.debugCode }) })
    const session = await verify.json()
    const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
    assert.equal(response.status, 403)
    assert.equal((await response.json()).error.code, 'FORBIDDEN')
})

test('regular email OTP with admin email only grants customer role', async () => {
    const email = 'admin@motodc.co'
    const requestOtp = await request('/api/v1/auth/email-otp/request', { method: 'POST', body: JSON.stringify({ email }) })
    const otpPayload = await requestOtp.json()
    const verify = await request('/api/v1/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ email, code: otpPayload.data.debugCode }) })
    const session = await verify.json()
    assert.equal(session.data.user.role, 'CUSTOMER')
    const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
    assert.equal(response.status, 403)
})

test('admin dashboard requires particular email and password with OTP', async () => {
    const email = 'admin@motodc.co'

    // 1. Wrong password rejected
    const badLogin = await request('/api/v1/auth/admin/login', { method: 'POST', body: JSON.stringify({ email, password: 'WrongPassword123!' }) })
    assert.equal(badLogin.status, 401)
    const badPayload = await badLogin.json()
    assert.equal(badPayload.error.code, 'INVALID_ADMIN_CREDENTIALS')

    // 2. Correct email and password triggers OTP
    const goodLogin = await request('/api/v1/auth/admin/login', { method: 'POST', body: JSON.stringify({ email, password: env.ADMIN_PASSWORD }) })
    assert.equal(goodLogin.status, 200)
    const loginPayload = await goodLogin.json()
    assert.ok(loginPayload.data.debugCode)

    // 3. Verify OTP grants ADMIN role
    const verify = await request('/api/v1/auth/admin/verify', { method: 'POST', body: JSON.stringify({ email, code: loginPayload.data.debugCode }) })
    assert.equal(verify.status, 200)
    const session = await verify.json()
    assert.equal(session.data.user.role, 'ADMIN')
    assert.ok(session.data.accessToken)

    // 4. Access admin dashboard with ADMIN token
    const response = await request('/api/v1/admin/dashboard', { headers: { authorization: `Bearer ${session.data.accessToken}` } })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).data.metrics.products > 0, true)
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
    const adminRegistration = await request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Soft Delete Admin', email: 'soft-delete-admin@example.com', password: 'SecurePass1' }) })
    users.get('email:soft-delete-admin@example.com').role = 'ADMIN'
    const adminLogin = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email: 'soft-delete-admin@example.com', password: 'SecurePass1' }) })
    const adminHeaders = { authorization: `Bearer ${(await adminLogin.json()).data.accessToken}` }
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

test.after(() => server.close())

