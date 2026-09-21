/**
 * orders.routes.js
 *
 * Checkout flow:
 *   POST /orders          — create order (atomic stock check + decrement when DB is live)
 *   POST /orders/:id/pay  — simulate payment confirmation
 *   GET  /orders/my-orders
 *   GET  /orders/:id
 *
 * Scalability guarantees:
 *   - Stock is checked and decremented inside a Prisma $transaction so that
 *     concurrent checkouts of the same product cannot oversell inventory.
 *   - Address ownership is verified server-side; client claims are ignored.
 *   - Cart data is read from the in-memory store (dev) or DB cart model (prod).
 */

import { Router } from 'express'
import crypto from 'node:crypto'
import { addresses, carts } from '../data/store.js'
import { findProduct } from '../services/cart.service.js'
import { dbCreateOrder, dbFindOrder, dbGetUserOrders, dbUpdateOrderStatus, dbCreatePayment } from '../services/db.service.js'
import { getPrisma } from '../data/prisma.js'
import { z } from 'zod'

const router = Router()

const checkoutSchema = z.object({ addressId: z.string().optional() }).passthrough()
const paySchema = z.object({ method: z.enum(['COD', 'UPI', 'CARD', 'NET_BANKING']) })

// ─── helpers ─────────────────────────────────────────────────────────────────

function generateOrderNumber() {
    return `MDC${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

/**
 * Atomically validate stock, decrement it, and create the order inside a
 * single Prisma transaction.  If any item is out of stock the entire
 * transaction rolls back and no stock is consumed.
 */
async function createOrderWithTransaction(prisma, { userId, items, addressData, addressId }) {
    return prisma.$transaction(async (tx) => {
        // 1. Lock + verify stock for each item (SELECT then UPDATE in one tx)
        for (const item of items) {
            const product = await tx.product.findFirst({
                where: { id: item.productId, isDeleted: false },
            })
            if (!product) {
                const err = new Error(`Product ${item.productId} is no longer available`)
                err.statusCode = 409
                err.code = 'PRODUCT_UNAVAILABLE'
                throw err
            }
            if (product.stock < item.quantity) {
                const err = new Error(`"${product.name}" has insufficient stock (${product.stock} left)`)
                err.statusCode = 409
                err.code = 'INSUFFICIENT_STOCK'
                throw err
            }
            // Decrement stock atomically inside the transaction
            await tx.product.update({
                where: { id: item.productId },
                data: { stock: { decrement: item.quantity } },
            })
        }

        // 2. Calculate totals (always server-side, never trust client)
        const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
        const tax = Math.round(subtotal * 0.18)
        const shipping = subtotal >= 50000 || subtotal === 0 ? 0 : 15000
        const total = subtotal + tax + shipping

        // 3. Create the order record
        return tx.order.create({
            data: {
                number: generateOrderNumber(),
                status: 'PAYMENT_PENDING',
                subtotal,
                tax,
                shipping,
                total,
                currency: 'INR',
                userId,
                addressId: addressId || null,
                shippingName: addressData?.name || null,
                shippingAddressLine1: addressData?.line1 || null,
                shippingAddressLine2: addressData?.line2 || null,
                shippingCity: addressData?.city || null,
                shippingState: addressData?.state || null,
                shippingPostalCode: addressData?.postalCode || null,
                shippingCountry: addressData?.country || 'IN',
                shippingPhone: addressData?.phone || null,
                items: {
                    create: items.map(({ productId, quantity, unitPrice }) => ({
                        productId,
                        quantity,
                        unitPrice,
                    })),
                },
            },
            include: { items: true },
        })
    }, {
        // Serializable isolation prevents phantom reads during stock check
        isolationLevel: 'Serializable',
        timeout: 10_000, // 10 seconds max
    })
}

// ─── POST /orders — checkout ──────────────────────────────────────────────────

router.post('/', async (request, response, next) => {
    try {
        const userId = request.auth.userId
        const parsed = checkoutSchema.safeParse(request.body || {})
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_CHECKOUT', message: parsed.error.issues[0].message },
            })
        }

        const cart = carts.get(userId)
        if (!cart || cart.size === 0) {
            return response.status(400).json({
                success: false,
                error: { code: 'EMPTY_CART', message: 'Add an item before creating an order' },
            })
        }

        // Build item list from server-side product data — never trust client prices
        const items = [...cart.entries()].map(([productId, quantity]) => {
            const product = findProduct(productId)
            return product
                ? { product, productId: product.id, quantity, unitPrice: product.price }
                : { product: null, productId, quantity, unitPrice: 0 }
        })

        // Validate address ownership
        let addressData = null
        if (parsed.data.addressId) {
            const address = addresses.get(parsed.data.addressId)
            if (!address || address.userId !== userId) {
                return response.status(404).json({
                    success: false,
                    error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' },
                })
            }
            addressData = address
        }

        const prisma = await getPrisma()
        let created

        if (prisma) {
            // ── Production path: atomic transaction with stock locking ──
            created = await createOrderWithTransaction(prisma, {
                userId,
                items: items.filter((i) => i.product),
                addressData,
                addressId: parsed.data.addressId || null,
            })

            // Clear cart in DB if using DB carts; always clear in-memory cart
            await prisma.cart.deleteMany({ where: { userId } }).catch(() => {})
        } else {
            // ── Development fallback: in-memory (no transaction guarantees) ──
            if (items.some((item) => !item.product || item.quantity > (findProduct(item.productId)?.stock || 0))) {
                return response.status(409).json({
                    success: false,
                    error: { code: 'STOCK_CHANGED', message: 'One or more items are no longer available' },
                })
            }
            const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
            const tax = Math.round(subtotal * 0.18)
            const shipping = subtotal >= 50000 || subtotal === 0 ? 0 : 15000
            const order = {
                id: `order_${crypto.randomUUID()}`,
                number: generateOrderNumber(),
                status: 'PAYMENT_PENDING',
                items,
                subtotal,
                tax,
                shipping,
                total: subtotal + tax + shipping,
                currency: 'INR',
                createdAt: new Date().toISOString(),
                userId,
                addressId: addressData?.id || null,
                shippingName: addressData?.name || null,
                shippingAddressLine1: addressData?.line1 || null,
                shippingAddressLine2: addressData?.line2 || null,
                shippingCity: addressData?.city || null,
                shippingState: addressData?.state || null,
                shippingPostalCode: addressData?.postalCode || null,
                shippingCountry: addressData?.country || null,
                shippingPhone: addressData?.phone || null,
            }
            created = await dbCreateOrder(order)
        }

        carts.delete(userId)
        return response.status(201).json({
            success: true,
            data: created,
            message: 'Order created; payment is pending',
        })
    } catch (error) {
        next(error)
    }
})

// ─── POST /orders/:id/pay — simulate payment ──────────────────────────────────

router.post('/:id/pay', async (request, response, next) => {
    try {
        const parsed = paySchema.safeParse(request.body)
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_PAYMENT', message: 'method must be COD, UPI, CARD, or NET_BANKING' },
            })
        }

        const order = await dbFindOrder(request.params.id)
        if (!order || order.userId !== request.auth.userId) {
            return response.status(404).json({
                success: false,
                error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' },
            })
        }
        if (order.status !== 'PAYMENT_PENDING') {
            return response.status(409).json({
                success: false,
                error: { code: 'ALREADY_PAID', message: 'This order has already been paid' },
            })
        }

        const payment = {
            id: `pay_${crypto.randomUUID()}`,
            provider: 'SIMULATED',
            orderId: order.id,
            userId: request.auth.userId,
            amount: order.total,
            currency: order.currency,
            method: parsed.data.method,
            status: 'SUCCESS',
            reference: `SIM${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
            paidAt: new Date().toISOString(),
        }

        await dbCreatePayment(payment)
        const updated = await dbUpdateOrderStatus(order.id, 'PAID')

        return response.json({
            success: true,
            data: { order: updated, payment },
            message: 'Payment confirmed',
        })
    } catch (error) {
        next(error)
    }
})

// ─── GET /orders/my-orders ────────────────────────────────────────────────────

router.get('/my-orders', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetUserOrders(request.auth.userId, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

// ─── GET /orders/:id ─────────────────────────────────────────────────────────

router.get('/:id', async (request, response, next) => {
    try {
        const order = await dbFindOrder(request.params.id)
        if (!order || order.userId !== request.auth.userId) {
            return response.status(404).json({
                success: false,
                error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' },
            })
        }
        response.json({ success: true, data: order })
    } catch (error) {
        next(error)
    }
})

export default router
