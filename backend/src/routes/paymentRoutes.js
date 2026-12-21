import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { isCodEnabled } from '../services/checkout.js'
import { requireCustomer } from '../middleware/auth.js'
import { getPrisma } from '../data/prisma.js'
import { dbCreatePayment, dbFindOrder, dbUpdateOrderStatus } from '../services/db.service.js'
import {
  checkCapture,
  createRazorpayOrder,
  getRazorpayConfig,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/paymentService.js'

const router = Router()

const createOrderSchema = z.object({
  orderId: z.string().min(1),
})

const verifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(5),
  razorpay_payment_id: z.string().min(5),
  razorpay_signature: z.string().min(10),
})

// Public non-secret payment capabilities endpoint (publishable keyId only)
router.get('/config', async (_request, response, next) => {
  try {
    response.json({ success: true, data: { ...getRazorpayConfig(), codEnabled: await isCodEnabled() } })
  } catch (error) { next(error) }
})

// Create Razorpay order for an existing PAYMENT_PENDING customer order
router.post('/razorpay/order', requireCustomer, async (request, response, next) => {
  const parsed = createOrderSchema.safeParse(request.body)
  if (!parsed.success) {
    return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: parsed.error.issues[0].message } })
  }

  try {
    const order = await dbFindOrder(parsed.data.orderId)
    if (!order || order.userId !== request.auth.userId) {
      return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
    }
    if (order.status !== 'PAYMENT_PENDING') {
      return response.status(409).json({ success: false, error: { code: 'ALREADY_PAID', message: 'Order payment is no longer pending' } })
    }

    const config = getRazorpayConfig()
    if (!config.razorpayEnabled) {
      return response.status(503).json({ success: false, error: { code: 'PAYMENT_GATEWAY_NOT_CONFIGURED', message: 'Online payments are unavailable.' } })
    }
    if (order.payment?.providerOrderId) {
      return response.json({ success: true, data: {
        orderId: order.id, orderNumber: order.number, keyId: config.keyId,
        razorpayOrderId: order.payment.providerOrderId, amount: order.total * 100,
        amountInr: order.total, currency: order.currency,
      } })
    }
    const rzp = await createRazorpayOrder({
      orderId: order.id,
      orderNumber: order.number,
      amount: order.total,
      currency: order.currency || 'INR',
    })

    await dbCreatePayment({
      id: order.payment?.id || `pay_${crypto.randomUUID()}`,
      provider: 'RAZORPAY',
      providerOrderId: rzp.providerOrderId,
      method: 'RAZORPAY',
      amount: order.total,
      currency: order.currency || 'INR',
      status: 'CREATED',
      orderId: order.id,
    })

    response.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        orderNumber: order.number,
        razorpayOrderId: rzp.providerOrderId,
        keyId: rzp.keyId,
        amount: rzp.amount,
        amountInr: order.total,
        currency: rzp.currency,
      },
    })
  } catch (error) {
    if (error.statusCode) {
      return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
    }
    next(error)
  }
})

// Verify Razorpay Checkout signature server-side before marking PAID
router.post('/razorpay/verify', requireCustomer, async (request, response, next) => {
  const parsed = verifySchema.safeParse(request.body)
  if (!parsed.success) {
    return response.status(400).json({ success: false, error: { code: 'INVALID_SIGNATURE_PAYLOAD', message: parsed.error.issues[0].message } })
  }

  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data
    const order = await dbFindOrder(orderId)
    if (!order || order.userId !== request.auth.userId) {
      return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
    }

    if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
      return response.status(409).json({
        success: false,
        error: { code: 'ORDER_NOT_PAYABLE', message: 'Order cannot be paid after cancellation or refund' },
      })
    }

    const valid = verifyRazorpayPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature })
    if (!valid) {
      return response.status(400).json({ success: false, error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Payment signature verification failed' } })
    }

    if (!order.payment?.providerOrderId || order.payment.providerOrderId !== razorpay_order_id) {
      return response.status(400).json({ success: false, error: { code: 'ORDER_MISMATCH', message: 'Payment order does not match checkout.' } })
    }
    if (order.payment.status === 'CAPTURED' && order.payment.providerPaymentId === razorpay_payment_id) {
      return response.json({ success: true, alreadyVerified: true, data: { order, payment: order.payment } })
    }
    if (order.status !== 'PAYMENT_PENDING' || !await checkCapture(order, razorpay_payment_id)) {
      return response.status(409).json({ success: false, error: {
        code: 'CAPTURE_PENDING', message: 'Payment is not confirmed yet. Check My Orders before retrying.',
      } })
    }

    const now = new Date()
    const prisma = await getPrisma()
    if (prisma) {
      const result = await prisma.$transaction(async (tx) => {
        const freshOrder = await tx.order.findUnique({ where: { id: order.id }, include: { payment: true } })
        if (freshOrder?.payment?.status === 'CAPTURED' && freshOrder.payment.providerPaymentId === razorpay_payment_id) {
          return { alreadyHandled: true, order: freshOrder, payment: freshOrder?.payment || null }
        }
        if (freshOrder?.status !== 'PAYMENT_PENDING' || freshOrder.payment?.providerOrderId !== razorpay_order_id) {
          throw Object.assign(new Error('Order has changed. Refresh your orders.'), { statusCode: 409, code: 'ORDER_CHANGED' })
        }
        const payment = await tx.payment.update({
          where: { id: freshOrder.payment.id, providerOrderId: razorpay_order_id },
          data: {
            provider: 'RAZORPAY',
            providerOrderId: razorpay_order_id,
            providerPaymentId: razorpay_payment_id,
            method: 'RAZORPAY',
            reference: razorpay_payment_id,
            signature: razorpay_signature,
            status: 'CAPTURED',
            paidAt: now,
            verifiedAt: now,
          },
        })
        const history = Array.isArray(freshOrder.statusHistory) ? freshOrder.statusHistory : []
        const updatedOrder = await tx.order.update({
          where: { id: freshOrder.id, status: 'PAYMENT_PENDING' },
          data: {
            status: 'PAID',
            statusHistory: [
              ...history,
              { status: 'PAID', note: `Razorpay payment verified (${razorpay_payment_id})`, timestamp: now.toISOString() },
            ],
          },
          include: { items: { include: { product: { select: { id: true, name: true, brand: true, image: true } } } }, payment: true },
        })
        return { alreadyHandled: false, order: updatedOrder, payment }
      }, { maxWait: 10_000, timeout: 25_000 })

      return response.json({
        success: true,
        alreadyVerified: result.alreadyHandled,
        data: { order: result.order, payment: result.payment },
        message: result.alreadyHandled ? 'Payment already verified' : 'Payment verified and confirmed',
      })
    }

    const payment = await dbCreatePayment({
      id: order.payment?.id || `pay_${crypto.randomUUID()}`,
      provider: 'RAZORPAY',
      providerOrderId: razorpay_order_id,
      providerPaymentId: razorpay_payment_id,
      method: 'RAZORPAY',
      reference: razorpay_payment_id,
      signature: razorpay_signature,
      status: 'CAPTURED',
      amount: order.total,
      currency: order.currency || 'INR',
      paidAt: now.toISOString(),
      verifiedAt: now.toISOString(),
      orderId: order.id,
    })

    const updated = await dbUpdateOrderStatus(order.id, 'PAID', {
      note: `Razorpay payment verified (${razorpay_payment_id})`,
    })

    response.json({
      success: true,
      data: { order: updated, payment },
      message: 'Payment verified and confirmed',
    })
  } catch (error) {
    next(error)
  }
})

// Verified Razorpay webhook endpoint (HMAC SHA-256 over raw body)
router.post('/razorpay/webhook', async (request, response, next) => {
  try {
    const signature = request.header('x-razorpay-signature')
    const rawBuf = request.rawBody || Buffer.from(JSON.stringify(request.body || {}))

    if (!verifyRazorpayWebhookSignature(rawBuf, signature)) {
      return response.status(401).json({
        success: false,
        error: { code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Webhook signature verification failed' },
      })
    }

    const event = request.body || {}
    const eventName = event.event
    const paymentEntity = event.payload?.payment?.entity
    const rzpOrderId = paymentEntity?.order_id || event.payload?.order?.entity?.id

    if (!rzpOrderId) {
      return response.json({ success: true, ignored: true })
    }

    const prisma = await getPrisma()
    if (prisma) {
      const paymentRow = await prisma.payment.findUnique({
        where: { providerOrderId: rzpOrderId },
        include: { order: true },
      })

      if (paymentRow) {
        if (eventName === 'payment.captured' || eventName === 'order.paid') {
          if (!paymentEntity?.id || paymentEntity.status !== 'captured' ||
              paymentEntity.amount !== paymentRow.amount * 100 || paymentEntity.currency !== paymentRow.currency ||
              paymentEntity.order_id !== paymentRow.providerOrderId) {
            return response.status(400).json({ success: false, error: { code: 'PAYMENT_MISMATCH', message: 'Payment details do not match the order.' } })
          }
          if (paymentRow.status === 'CAPTURED') {
            return response.json({ success: true, received: true, duplicate: true })
          }
          await prisma.$transaction(async (tx) => {
            const freshPay = await tx.payment.findUnique({
              where: { id: paymentRow.id },
              include: { order: true },
            })
            if (!freshPay || freshPay.status === 'CAPTURED' || freshPay.order?.status !== 'PAYMENT_PENDING' || freshPay.providerOrderId !== rzpOrderId) return
            await tx.payment.update({
              where: { id: freshPay.id },
              data: {
                providerPaymentId: paymentEntity?.id || freshPay.providerPaymentId,
                status: 'CAPTURED',
                method: paymentEntity?.method?.toUpperCase() || freshPay.method || 'RAZORPAY',
                reference: paymentEntity?.id || freshPay.reference,
                rawPayload: event,
                paidAt: new Date(),
                verifiedAt: new Date(),
              },
            })
            if (freshPay.order?.status === 'PAYMENT_PENDING') {
              const history = Array.isArray(freshPay.order.statusHistory) ? freshPay.order.statusHistory : []
              await tx.order.update({
                where: { id: freshPay.orderId, status: 'PAYMENT_PENDING' },
                data: {
                  status: 'PAID',
                  statusHistory: [
                    ...history,
                    { status: 'PAID', note: `Webhook confirmed (${eventName})`, timestamp: new Date().toISOString() },
                  ],
                },
              })
            }
          }, { maxWait: 10_000, timeout: 25_000 })
        } else if (eventName === 'payment.failed') {
          if (paymentRow.order?.status === 'PAYMENT_PENDING' && paymentRow.status !== 'CAPTURED') {
            await prisma.payment.updateMany({
              where: { id: paymentRow.id, status: 'CREATED' },
              data: { status: 'FAILED', rawPayload: event },
            })
          }
        } else if (eventName === 'refund.processed') {
          await prisma.payment.update({
            where: { id: paymentRow.id },
            data: { status: 'REFUNDED', rawPayload: event },
          })
        }
      }
    }

    response.json({ success: true, received: true })
  } catch (error) {
    next(error)
  }
})

export default router
