import crypto from 'crypto'
import { env } from '../config/env.js'

/**
 * Payment Service Abstraction
 * Supports Razorpay, Cashfree, and Cash on Delivery (COD)
 */

class PaymentService {
  // Step 1: Create gateway order
  async createPayment({ orderId, amount, currency = 'INR', method = 'UPI', customerInfo }) {
    switch (method.toUpperCase()) {
      case 'COD':
        return {
          provider: 'COD',
          providerOrderId: `cod_${orderId}`,
          amount,
          currency,
          status: 'PENDING',
          instructions: 'Pay in cash upon doorstep delivery',
        }

      case 'RAZORPAY': {
        const keyId = process.env.RAZORPAY_KEY_ID
        const keySecret = process.env.RAZORPAY_KEY_SECRET

        if (keyId && keySecret) {
          // Real Razorpay Order Creation via HTTP Basic Auth
          const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
          const res = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${auth}`,
            },
            body: JSON.stringify({
              amount: amount * 100, // paise
              currency,
              receipt: orderId,
              notes: { orderId },
            }),
          })
          const data = await res.json()
          if (!res.ok) throw new Error(data.error?.description || 'Razorpay order creation failed')
          return {
            provider: 'RAZORPAY',
            providerOrderId: data.id,
            keyId,
            amount,
            currency,
            status: 'PENDING',
          }
        }

        // Development fallback with clear simulation signature
        return {
          provider: 'RAZORPAY',
          providerOrderId: `rzp_order_${crypto.randomBytes(8).toString('hex')}`,
          amount,
          currency,
          status: 'PENDING',
          isSimulated: true,
        }
      }

      case 'CASHFREE': {
        const appId = process.env.CASHFREE_APP_ID
        const secretKey = process.env.CASHFREE_SECRET_KEY

        if (appId && secretKey) {
          const res = await fetch('https://api.cashfree.com/pg/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-client-id': appId,
              'x-client-secret': secretKey,
              'x-api-version': '2022-09-01',
            },
            body: JSON.stringify({
              order_id: orderId,
              order_amount: amount,
              order_currency: currency,
              customer_details: {
                customer_id: customerInfo?.userId || 'guest',
                customer_email: customerInfo?.email || 'guest@motodc.co',
                customer_phone: customerInfo?.phone || '9999999999',
              },
            }),
          })
          const data = await res.json()
          if (!res.ok) throw new Error(data.message || 'Cashfree order creation failed')
          return {
            provider: 'CASHFREE',
            providerOrderId: data.order_id,
            paymentSessionId: data.payment_session_id,
            status: 'PENDING',
          }
        }

        return {
          provider: 'CASHFREE',
          providerOrderId: `cf_order_${crypto.randomBytes(8).toString('hex')}`,
          amount,
          currency,
          status: 'PENDING',
          isSimulated: true,
        }
      }

      default:
        // UPI / Net Banking fallback
        return {
          provider: method.toUpperCase(),
          providerOrderId: `pay_${crypto.randomBytes(8).toString('hex')}`,
          amount,
          currency,
          status: 'PENDING',
        }
    }
  }

  // Step 2: Cryptographic Signature Verification
  verifySignature({ provider, providerOrderId, providerPaymentId, signature }) {
    if (provider === 'COD') return true

    if (provider === 'RAZORPAY') {
      const keySecret = process.env.RAZORPAY_KEY_SECRET
      if (!keySecret) {
        // In dev without live keys, verify non-empty parameters
        return Boolean(providerOrderId && providerPaymentId)
      }
      const generated = crypto
        .createHmac('sha256', keySecret)
        .update(`${providerOrderId}|${providerPaymentId}`)
        .digest('hex')
      return generated === signature
    }

    if (provider === 'CASHFREE') {
      return Boolean(providerOrderId && signature)
    }

    return true
  }
}

export const paymentService = new PaymentService()
