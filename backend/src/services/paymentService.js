import crypto from 'node:crypto'
import { env } from '../config/environment.js'

export function getRazorpayConfig() {
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim()
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim()
  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim()
  const enabled = Boolean(keyId && keySecret && webhookSecret && /^rzp_(test|live)_/.test(keyId))
  return {
    razorpayEnabled: enabled,
    keyId: enabled ? keyId : null,
    mode: keyId.startsWith('rzp_test_') ? 'test' : keyId ? 'live' : 'unconfigured',
    webhookConfigured: Boolean(webhookSecret),
    codEnabled: true,
  }
}

export async function createRazorpayOrder({ orderId, orderNumber, amount, currency = 'INR' }) {
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim()
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim()

  if (!keyId || !keySecret) {
    const err = new Error('Razorpay keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server')
    err.statusCode = 503
    err.code = 'PAYMENT_GATEWAY_NOT_CONFIGURED'
    throw err
  }

  const amountPaise = Math.round(Number(amount) * 100)
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    const err = new Error('Invalid order payment amount')
    err.statusCode = 400
    err.code = 'INVALID_AMOUNT'
    throw err
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    signal: AbortSignal.timeout(12000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency,
      receipt: orderNumber || orderId,
      notes: { orderId, orderNumber: orderNumber || '' },
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.id || data.amount !== amountPaise || data.currency !== currency) {
    const err = new Error(data?.error?.description || 'Failed to create Razorpay order')
    err.statusCode = 502
    err.code = 'RAZORPAY_ORDER_FAILED'
    throw err
  }

  return {
    provider: 'RAZORPAY',
    providerOrderId: data.id,
    keyId,
    amount: data.amount,
    amountInr: amount,
    currency: data.currency || currency,
  }
}

export function verifyRazorpayPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim()
  if (!keySecret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false
  }
  const body = `${razorpay_order_id}|${razorpay_payment_id}`
  const expected = crypto.createHmac('sha256', keySecret).update(body).digest('hex')
  const expectedBuf = Buffer.from(expected, 'utf8')
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8')
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)
}

export function verifyRazorpayWebhookSignature(rawBodyBuffer, signatureHeader) {
  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim()
  if (!webhookSecret || !signatureHeader || !rawBodyBuffer) {
    return false
  }
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBodyBuffer).digest('hex')
  const expectedBuf = Buffer.from(expected, 'utf8')
  const actualBuf = Buffer.from(String(signatureHeader), 'utf8')
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)
}

export async function refundRazorpayPayment({ paymentId, amountPaise = null, reason = '' }) {
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim()
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim()

  if (!keyId || !keySecret) {
    const err = new Error('Razorpay keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server for gateway refunds')
    err.statusCode = 503
    err.code = 'PAYMENT_GATEWAY_NOT_CONFIGURED'
    throw err
  }
  if (!paymentId) {
    const err = new Error('Missing Razorpay payment ID for refund')
    err.statusCode = 400
    err.code = 'MISSING_PAYMENT_ID'
    throw err
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
  const body = {}
  if (amountPaise && Number(amountPaise) > 0) body.amount = Math.round(Number(amountPaise))
  if (reason) body.notes = { reason: String(reason).slice(0, 200) }

  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    signal: AbortSignal.timeout(12000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data?.error?.description || 'Razorpay refund request failed')
    err.statusCode = 502
    err.code = 'RAZORPAY_REFUND_FAILED'
    throw err
  }

  return {
    refundId: data.id,
    paymentId,
    amount: data.amount,
    status: data.status || 'processed',
  }
}

export async function checkCapture(order, paymentId) {
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: 'Basic ' + auth }, redirect: 'error', signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) return false
  const payment = await response.json()
  return payment.status === 'captured' && payment.captured === true &&
    payment.id === paymentId && payment.order_id === order.payment.providerOrderId &&
    payment.amount === order.total * 100 && payment.currency === order.currency
}
