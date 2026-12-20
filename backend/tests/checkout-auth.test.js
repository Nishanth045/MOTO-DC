import assert from 'node:assert/strict'
import { test, after, afterEach } from 'node:test'
import { app } from '../src/app.js'
import { env } from '../src/config/environment.js'
import { users, products, orders, storeSettings } from '../src/data/store.js'
import {
    clearCapturedTestEmails, getCapturedTestOtp, setTestOtpDeliveryFailure,
    setTestBrevoFetch, sendAdminOtpEmail, sendCustomerOtpEmail,
} from '../src/services/email.service.js'
import { expireOtpChallengeForTest } from '../src/services/auth.service.js'

const server = app.listen(0, '127.0.0.1')
await new Promise((resolve) => server.once('listening', resolve))
after(() => server.close())
afterEach(clearCapturedTestEmails)
async function post(path, payload, token, key) {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = 'Bearer ' + token
    if (key) headers['Idempotency-Key'] = key
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
        method: 'POST', headers, body: JSON.stringify(payload),
    })
    return { status: res.status, ...await res.json() }
}

test('signup requires a fresh code for the same account details before issuing any session', async () => {
    const details = { email: 'signup@example.com', name: 'Rider', password: 'TestPassword1' }
    const identity = 'signup:' + details.email
    setTestOtpDeliveryFailure(true)
    assert.equal((await post('auth/register', details)).status, 503)
    setTestOtpDeliveryFailure(false)
    const start = await post('auth/register', details)
    assert.equal(start.status, 202)
    const code = getCapturedTestOtp(identity)
    assert.match(code, /^\d{6}$/)
    assert.ok(!JSON.stringify(start).includes(code))
    assert.ok(!start.data.accessToken && !start.data.user)
    assert.equal((await post('auth/register', { ...details, name: 'Changed', code })).status, 400)
    assert.equal((await post('auth/email-otp/verify', { email: details.email, code })).status, 400)
    assert.equal((await post('auth/login', details)).status, 401)
    assert.equal(users.has('email:' + details.email), false)
    await expireOtpChallengeForTest(identity)
    assert.equal((await post('auth/register', { ...details, code })).error.code, 'OTP_EXPIRED')
    await post('auth/register', details)
    const verified = await post('auth/register', { ...details, code: getCapturedTestOtp(identity) })
    assert.equal(verified.status, 201)
    assert.equal(verified.data.user.role, 'CUSTOMER')
    assert.ok(verified.data.accessToken && verified.data.refreshToken)
})

test('Brevo HTTPS accepts only a message receipt, hides provider failures and sends all OTP purposes', async () => {
    const saved = { BREVO_API_KEY: env.BREVO_API_KEY, BREVO_SENDER_EMAIL: env.BREVO_SENDER_EMAIL }
    try {
        env.BREVO_API_KEY = 'fixture'
        env.BREVO_SENDER_EMAIL = 'shop@example.com'
        const messages = []
        setTestBrevoFetch(async (url, opts) => {
            messages.push({ url, opts })
            return Response.json({ messageId: 'receipt' }, { status: 201 })
        })
        const email = 'rider@example.com'
        await sendAdminOtpEmail(email, '115599')
        await sendCustomerOtpEmail(email, '115599', 5, 'PASSWORD_RESET')
        await sendCustomerOtpEmail(email, '115599', 5, 'SIGN_UP')
        await sendCustomerOtpEmail(email, '115599')
        assert.equal(messages.length, 4)
        for (const { url, opts } of messages) {
            assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
            assert.equal(opts.method, 'POST')
            assert.equal(opts.headers['api-key'], 'fixture')
            const payload = JSON.parse(opts.body)
            assert.equal(payload.sender.email, env.BREVO_SENDER_EMAIL)
            assert.deepEqual(payload.to, [{ email }])
            assert.match(payload.textContent, /115599/)
            assert.match(payload.htmlContent, /115599/)
        }
        for (const status of [401, 429, 500, 200]) {
            setTestBrevoFetch(async () => Response.json({ message: 'private provider details' }, { status }))
            const result = await post('auth/email-otp/request', { email })
            assert.equal(result.status, 503)
            assert.equal(result.error.code, 'OTP_DELIVERY_FAILED')
            assert.doesNotMatch(JSON.stringify(result), /provider details|fixture/)
        }
    } finally {
        Object.assign(env, saved)
    }
})

test('customer sign-in and refresh stay customer-only after admin login, and resending requires a pending admin login', async () => {
    const email = 'owner@example.com'
    const saved = { ADMIN_EMAIL: env.ADMIN_EMAIL, ADMIN_PASSWORD_HASH: env.ADMIN_PASSWORD_HASH, ADMIN_PASSWORD: env.ADMIN_PASSWORD }
    try {
        Object.assign(env, { ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: undefined, ADMIN_PASSWORD: 'Local-Test-Only' })
        assert.equal((await post('admin/auth/resend-otp', { email })).status, 401)
        await post('auth/email-otp/request', { email })
        const old = await post('auth/email-otp/verify', { email, code: getCapturedTestOtp(email) })
        await post('admin/auth/login', { email, password: env.ADMIN_PASSWORD })
        assert.equal((await post('admin/auth/resend-otp', { email })).status, 200)
        const admin = await post('admin/auth/verify-otp', { email, otp: getCapturedTestOtp('admin:' + email) })
        assert.equal(admin.data.user.role, 'ADMIN')
        assert.equal((await post('admin/auth/resend-otp', { email })).status, 401)
        assert.equal((await post('auth/refresh', { refreshToken: admin.data.refreshToken })).data.user.role, 'ADMIN')
        assert.equal((await post('auth/refresh', { refreshToken: old.data.refreshToken })).data.user.role, 'CUSTOMER')
        await post('auth/email-otp/request', { email })
        const renewed = await post('auth/email-otp/verify', { email, code: getCapturedTestOtp(email) })
        assert.equal(renewed.data.user.role, 'CUSTOMER')
    } finally {
        Object.assign(env, saved)
    }
})

test('COD review is read-only, verifies current totals, and retries create only one confirmed unpaid order', async () => {
    const email = 'cod@example.com'
    await post('auth/email-otp/request', { email })
    const { accessToken } = (await post('auth/email-otp/verify', { email, code: getCapturedTestOtp(email) })).data
    const product = products[0]
    const before = product.stock
    const address = await post('addresses', {
        name: 'Test Rider', line1: 'Test Road', phone: '9000000000', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600001',
    }, accessToken)
    const details = { addressId: address.data.id }
    const add = (quantity) => post('cart/items', { productId: product.id, quantity }, accessToken)
    await add(1)
    assert.equal((await post('orders/preview', { addressId: 'missing' }, accessToken)).status, 404)
    assert.equal((await post('orders/preview', { ...details, couponCode: 'NO' }, accessToken)).status, 400)
    const first = (await post('orders/preview', details, accessToken)).data
    assert.equal(orders.size, 0)
    assert.equal(product.stock, before)
    await add(2)
    const confirm = (quote) => post('orders', { ...details, method: 'COD', quote }, accessToken, 'retry-cod')
    assert.equal((await confirm(first.quote)).status, 409)
    assert.equal(product.stock, before)
    const updated = (await post('orders/preview', details, accessToken)).data
    storeSettings.set('payment_methods', { items: [{ type: 'COD', enabled: false }] })
    assert.equal((await confirm(updated.quote)).error.code, 'COD_UNAVAILABLE')
    storeSettings.delete('payment_methods')
    const order = (await confirm(updated.quote)).data
    assert.equal(order.total, updated.total)
    assert.equal(order.status, 'CONFIRMED')
    assert.equal(order.payment.status, 'PENDING_COD')
    assert.equal((await confirm(updated.quote)).data.id, order.id)
    assert.equal(product.stock, before - 2)
    assert.equal(orders.size, 1)
    assert.equal((await post('orders/' + order.id + '/cancel', {}, accessToken)).status, 200)
    assert.equal(product.stock, before)
})
