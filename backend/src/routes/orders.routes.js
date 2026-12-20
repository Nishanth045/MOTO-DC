/**
 * orders.routes.js — Idempotent, atomic checkout, stock reservation & order tracking
 */

import { Router } from 'express'
import crypto from 'node:crypto'
import { addresses, coupons as memCoupons } from '../data/store.js'
import { clearUserCart, findProduct, findProductById, getUserCartSummary } from '../services/cart.service.js'
import {
    dbCreateOrder,
    dbCreatePayment,
    dbFindOrder,
    dbGetStoreSettings,
    dbGetUserOrders,
    dbUpdateOrderStatus,
} from '../services/db.service.js'
import { getPrisma } from '../data/prisma.js'
import { isCodEnabled } from '../services/checkout.js'
import { env } from '../config/environment.js'
import { z } from 'zod'

const router = Router()

const checkoutSchema = z.object({
    addressId: z.string().min(1).optional(),
    method: z.literal('COD').optional(),
    quote: z.string().length(64).optional(),
    couponCode: z.string().trim().max(32).optional(),
    idempotencyKey: z.string().trim().max(100).optional(),
    shippingName: z.string().trim().max(80).optional(),
    shippingPhone: z.string().trim().max(20).optional(),
    shippingAddressLine1: z.string().trim().max(120).optional(),
    shippingCity: z.string().trim().max(80).optional(),
    shippingState: z.string().trim().max(80).optional(),
    shippingPostalCode: z.string().trim().max(12).optional(),
}).passthrough()

const paySchema = z.object({
    method: z.enum(['COD', 'UPI', 'CARD', 'NET_BANKING', 'RAZORPAY']),
})

function generateOrderNumber() {
    return `MDC${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

async function computePricingRules() {
    const settings = await dbGetStoreSettings('general')
    return {
        freeShippingThreshold: Number(settings?.freeShippingThreshold ?? 3000),
        shippingFee: Number(settings?.shippingFee ?? 150),
        taxRate: Number(settings?.taxRatePercent ?? 18) / 100,
    }
}

function checkoutError(message, code = 'CHECKOUT_CHANGED', statusCode = 409) {
    return Object.assign(new Error(message), { code, statusCode })
}

async function priceCart(items, pricing, couponCode, db) {
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    let discount = 0
    let appliedCoupon = null
    if (couponCode) {
        const code = couponCode.toUpperCase()
        const coupon = db ? await db.coupon.findUnique({ where: { code } }) : memCoupons.get(code)
        if (!coupon?.active || (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date())) {
            throw checkoutError('This coupon is invalid or expired. Remove it or try another code.', 'INVALID_COUPON', 400)
        }
        appliedCoupon = code
        discount = coupon.discountType === 'PERCENT'
            ? Math.round((subtotal * Math.min(100, coupon.discountValue)) / 100)
            : Math.min(subtotal, coupon.discountValue)
    }
    const net = Math.max(0, subtotal - discount)
    const tax = Math.round(net * pricing.taxRate)
    const shipping = net >= pricing.freeShippingThreshold || net === 0 ? 0 : pricing.shippingFee
    return { subtotal, discount, tax, shipping, total: net + tax + shipping, appliedCoupon }
}

function quoteId(items, totals, address) {
    if (!address?.name || !address?.phone || !address.line1 || !address.city || !address.state || !address.postalCode) {
        throw checkoutError('Please add a complete delivery address with your name and phone.', 'ADDRESS_REQUIRED', 400)
    }
    const lines = items.map(({ productId, variantId, quantity, unitPrice }) =>
        JSON.stringify([productId, variantId || null, quantity, unitPrice])).sort()
    const destination = [address.userId, address.id, address.name, address.phone, address.line1, address.line2,
        address.city, address.state, address.postalCode, address.country]
    return crypto.createHash('sha256').update(JSON.stringify([lines, totals, destination])).digest('hex')
}

function validateQuote(details, items, totals, address) {
    if (details.method === 'COD' && quoteId(items, totals, address) !== details.quote) {
        throw checkoutError('Your cart, price or address changed. Close this window and review your order again.')
    }
}

function codPayment(number, amount) {
    return { provider: 'COD', method: 'COD', amount, currency: 'INR', status: 'PENDING_COD', reference: `COD-${number}` }
}

function initialOrderState(cod) {
    const status = cod ? 'CONFIRMED' : 'PAYMENT_PENDING'
    const note = cod ? 'Cash on Delivery confirmed' : 'Order created'
    return { status, statusHistory: [{ status, note, timestamp: new Date().toISOString() }] }
}

// Review does not create an order, change stock or clear the customer's cart.
router.post('/preview', async (request, response, next) => {
    try {
        const { addressId, couponCode } = checkoutSchema.parse(request.body)
        const userId = request.auth.userId
        if (!await isCodEnabled()) throw checkoutError('Cash on delivery is temporarily unavailable.', 'COD_UNAVAILABLE')
        const prisma = await getPrisma()
        const address = addressId && (prisma
            ? await prisma.address.findFirst({ where: { id: addressId, userId } })
            : addresses.get(addressId))
        if (!address || address.userId !== userId) throw checkoutError('Please select a delivery address.', 'ADDRESS_NOT_FOUND', 404)
        const cart = await getUserCartSummary(userId)
        if (!cart.items.length) throw checkoutError('Add an item before checkout.', 'EMPTY_CART', 400)
        const items = cart.items.map((item) => ({ ...item, unitPrice: Number(item.product.price) }))
        const totals = await priceCart(items, await computePricingRules(), couponCode, prisma)
        const lines = items.map(({ id, product, variantLabel, quantity, unitPrice }) => ({
            id, name: variantLabel ? `${product.name} (${variantLabel})` : product.name, quantity, amount: quantity * unitPrice,
        }))
        const destination = [address.name, address.line1, address.line2, address.city, address.state, address.postalCode].filter(Boolean).join(', ')
        response.json({ success: true, data: { ...totals, lines, destination, quote: quoteId(items, totals, address) } })
    } catch (error) {
        if (error instanceof z.ZodError) return response.status(400).json({ success: false, error: { code: 'INVALID_CHECKOUT', message: error.issues[0].message } })
        if (error.statusCode) return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
        next(error)
    }
})

async function createOrderWithTransaction(prisma, { userId, addressId, inlineShipping, couponCode, idempotencyKey }) {
    const pricing = await computePricingRules()

    return prisma.$transaction(async (tx) => {
        // 0. Idempotency check prevents duplicate order creation on network retry
        if (idempotencyKey) {
            const existingOrder = await tx.order.findFirst({
                where: { idempotencyKey, userId },
                include: { items: true, payment: true },
            })
            if (existingOrder) {
                return { existing: true, order: existingOrder }
            }
        }

        // 1. Read authoritative cart directly from PostgreSQL
        const cart = await tx.cart.findUnique({
            where: { userId },
            include: { items: { include: { product: true, variant: true } } },
        })
        if (!cart || cart.items.length === 0) {
            const err = new Error('Add an item before creating an order')
            err.statusCode = 400
            err.code = 'EMPTY_CART'
            throw err
        }

        // 2. Verify address ownership if addressId provided
        let addressRow = null
        if (addressId) {
            addressRow = await tx.address.findFirst({ where: { id: addressId, userId } })
            if (!addressRow) {
                const err = new Error('Address not found')
                err.statusCode = 404
                err.code = 'ADDRESS_NOT_FOUND'
                throw err
            }
        }

        // 3. Atomic stock check + decrement inside transaction (prevents overselling)
        const orderItemsData = []
        for (const entry of cart.items) {
            const product = await tx.product.findFirst({
                where: { id: entry.productId, isDeleted: false, status: 'ACTIVE' },
                include: { variants: true },
            })
            if (!product) {
                const err = new Error('One or more items in your cart are no longer available')
                err.statusCode = 409
                err.code = 'PRODUCT_UNAVAILABLE'
                throw err
            }

            const hasVariants = Array.isArray(product.variants) && product.variants.length > 0
            if (hasVariants) {
                const targetVariant = entry.variantId
                    ? product.variants.find((v) => v.id === entry.variantId)
                    : product.variants.filter((v) => v.status === 'ACTIVE').length === 1
                        ? product.variants.find((v) => v.status === 'ACTIVE')
                        : null

                if (!targetVariant || targetVariant.status !== 'ACTIVE') {
                    const err = new Error(`Selected option for "${product.name}" is no longer available`)
                    err.statusCode = 409
                    err.code = 'VARIANT_UNAVAILABLE'
                    throw err
                }

                const decVar = await tx.productVariant.updateMany({
                    where: {
                        id: targetVariant.id,
                        productId: product.id,
                        status: 'ACTIVE',
                        stock: { gte: entry.quantity },
                    },
                    data: { stock: { decrement: entry.quantity } },
                })

                if (decVar.count === 0) {
                    const err = new Error(`"${product.name} (${targetVariant.label})" has insufficient stock (${targetVariant.stock} left)`)
                    err.statusCode = 409
                    err.code = 'INSUFFICIENT_STOCK'
                    throw err
                }

                const freshVariants = await tx.productVariant.findMany({
                    where: { productId: product.id, status: 'ACTIVE' },
                })
                const nextParentStock = freshVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
                await tx.product.update({
                    where: { id: product.id },
                    data: { stock: nextParentStock },
                })

                orderItemsData.push({
                    productId: product.id,
                    variantId: targetVariant.id,
                    variantLabel: targetVariant.label,
                    quantity: entry.quantity,
                    unitPrice: targetVariant.price,
                    previousStock: targetVariant.stock,
                    newStock: targetVariant.stock - entry.quantity,
                })
                continue
            }

            const dec = await tx.product.updateMany({
                where: {
                    id: product.id,
                    isDeleted: false,
                    status: 'ACTIVE',
                    stock: { gte: entry.quantity },
                },
                data: { stock: { decrement: entry.quantity } },
            })

            if (dec.count === 0) {
                const err = new Error(`"${product.name}" has insufficient stock (${product.stock} left)`)
                err.statusCode = 409
                err.code = 'INSUFFICIENT_STOCK'
                throw err
            }

            orderItemsData.push({
                productId: product.id,
                variantId: null,
                variantLabel: null,
                quantity: entry.quantity,
                unitPrice: product.price,
                previousStock: product.stock,
                newStock: product.stock - entry.quantity,
            })
        }

        // 4. Calculate totals & optional coupon server-side
        const totals = await priceCart(orderItemsData, pricing, couponCode, tx)
        const { subtotal, discount, tax, shipping, total, appliedCoupon } = totals
        const cod = inlineShipping.method === 'COD'
        validateQuote(inlineShipping, orderItemsData, totals, addressRow)
        const orderNumber = generateOrderNumber()

        const created = await tx.order.create({
            data: {
                number: orderNumber,
                idempotencyKey: idempotencyKey || null,
                ...initialOrderState(cod),
                ...(cod ? { payment: { create: codPayment(orderNumber, total) } } : {}),
                subtotal,
                discount,
                tax,
                shipping,
                total,
                couponCode: appliedCoupon,
                currency: 'INR',
                userId,
                addressId: addressRow?.id || null,
                shippingName: addressRow?.name || inlineShipping?.shippingName || null,
                shippingAddressLine1: addressRow?.line1 || inlineShipping?.shippingAddressLine1 || null,
                shippingAddressLine2: addressRow?.line2 || null,
                shippingCity: addressRow?.city || inlineShipping?.shippingCity || null,
                shippingState: addressRow?.state || inlineShipping?.shippingState || null,
                shippingPostalCode: addressRow?.postalCode || inlineShipping?.shippingPostalCode || null,
                shippingCountry: addressRow?.country || 'IN',
                shippingPhone: addressRow?.phone || inlineShipping?.shippingPhone || null,
                items: {
                    create: orderItemsData.map(({ productId, variantId, variantLabel, quantity, unitPrice }) => ({
                        productId,
                        variantId,
                        variantLabel,
                        quantity,
                        unitPrice,
                    })),
                },
            },
            include: { items: true, payment: true },
        })

        // 5. Record InventoryTransaction ledger rows
        await tx.inventoryTransaction.createMany({
            data: orderItemsData.map((item) => ({
                productId: item.productId,
                delta: -item.quantity,
                previousStock: item.previousStock,
                newStock: item.newStock,
                reason: 'ORDER_CHECKOUT',
                actorId: userId,
                referenceId: orderNumber,
            })),
        })

        // 6. Clear cart atomically in the same transaction
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } })

        return { existing: false, order: created }
    }, {
        isolationLevel: 'Serializable',
        maxWait: 10_000,
        timeout: 25_000,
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

        const idempotencyKey = request.header('idempotency-key') || parsed.data.idempotencyKey || undefined
        const cod = parsed.data.method === 'COD'
        if (cod && (!idempotencyKey || idempotencyKey.length > 100 || !parsed.data.quote || !parsed.data.addressId)) {
            throw checkoutError('Please review the order before confirming.', 'REVIEW_REQUIRED', 400)
        }
        if (cod && !await isCodEnabled()) throw checkoutError('Cash on delivery is temporarily unavailable.', 'COD_UNAVAILABLE')
        const prisma = await getPrisma()

        if (prisma) {
            const { existing, order } = await createOrderWithTransaction(prisma, {
                userId,
                addressId: parsed.data.addressId || null,
                inlineShipping: parsed.data,
                couponCode: parsed.data.couponCode,
                idempotencyKey,
            })
            return response.status(existing ? 200 : 201).json({
                success: true,
                data: order,
                message: existing ? 'Order already created for this checkout request' : cod ? 'Cash on Delivery confirmed' : 'Order created; payment is pending',
            })
        }

        // In-memory test / USE_DATABASE=false path
        if (idempotencyKey) {
            const { items: existingOrders } = await dbGetUserOrders(userId, { limit: 100 })
            const existing = existingOrders.find((o) => o.idempotencyKey === idempotencyKey)
            if (existing) {
                return response.status(200).json({ success: true, data: existing, message: 'Order already created' })
            }
        }

        const cartSummary = await getUserCartSummary(userId)
        if (!cartSummary.items || cartSummary.items.length === 0) {
            return response.status(400).json({
                success: false,
                error: { code: 'EMPTY_CART', message: 'Add an item before creating an order' },
            })
        }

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

        const items = []
        const reservations = []
        for (const entry of cartSummary.items) {
            const product = findProductById(entry.productId) || await findProduct(entry.productId)
            if (!product) {
                return response.status(409).json({
                    success: false,
                    error: { code: 'STOCK_CHANGED', message: 'One or more items are no longer available' },
                })
            }
            const hasVariants = Array.isArray(product.variants) && product.variants.length > 0
            if (hasVariants) {
                const targetVariant = entry.variantId
                    ? product.variants.find((v) => v.id === entry.variantId && (v.status || 'ACTIVE') === 'ACTIVE')
                    : product.variants.filter((v) => (v.status || 'ACTIVE') === 'ACTIVE').length === 1
                        ? product.variants.find((v) => (v.status || 'ACTIVE') === 'ACTIVE')
                        : null
                if (!targetVariant || entry.quantity > Number(targetVariant.stock || 0)) {
                    return response.status(409).json({
                        success: false,
                        error: { code: 'STOCK_CHANGED', message: 'One or more options are no longer available' },
                    })
                }
                reservations.push(() => {
                    targetVariant.stock -= entry.quantity
                    product.stock = product.variants
                        .filter((v) => (v.status || 'ACTIVE') === 'ACTIVE')
                        .reduce((sum, v) => sum + Number(v.stock || 0), 0)
                })
                items.push({
                    product,
                    productId: product.id,
                    variantId: targetVariant.id,
                    variantLabel: targetVariant.label,
                    quantity: entry.quantity,
                    unitPrice: Number(targetVariant.price),
                })
            } else {
                if (entry.quantity > product.stock) {
                    return response.status(409).json({
                        success: false,
                        error: { code: 'STOCK_CHANGED', message: 'One or more items are no longer available' },
                    })
                }
                reservations.push(() => { product.stock -= entry.quantity })
                items.push({
                    product,
                    productId: product.id,
                    variantId: null,
                    variantLabel: null,
                    quantity: entry.quantity,
                    unitPrice: product.price,
                })
            }
        }

        const totals = await priceCart(items, await computePricingRules(), parsed.data.couponCode)
        const { subtotal, discount, tax, shipping, total, appliedCoupon } = totals
        validateQuote(parsed.data, items, totals, addressData)
        const number = generateOrderNumber()
        const order = {
            id: `order_${crypto.randomUUID()}`,
            number,
            idempotencyKey: idempotencyKey || null,
            ...initialOrderState(cod),
            couponCode: appliedCoupon,
            items,
            subtotal,
            discount,
            tax,
            shipping,
            total,
            currency: 'INR',
            createdAt: new Date().toISOString(),
            userId,
            addressId: addressData?.id || null,
            shippingName: addressData?.name || parsed.data.shippingName || null,
            shippingAddressLine1: addressData?.line1 || parsed.data.shippingAddressLine1 || null,
            shippingAddressLine2: addressData?.line2 || null,
            shippingCity: addressData?.city || parsed.data.shippingCity || null,
            shippingState: addressData?.state || parsed.data.shippingState || null,
            shippingPostalCode: addressData?.postalCode || parsed.data.shippingPostalCode || null,
            shippingCountry: addressData?.country || 'IN',
            shippingPhone: addressData?.phone || parsed.data.shippingPhone || null,
        }

        for (const reserve of reservations) reserve()
        if (cod) {
            order.payment = await dbCreatePayment({ ...codPayment(number, total), id: crypto.randomUUID(), orderId: order.id })
        }
        const created = await dbCreateOrder(order)
        await clearUserCart(userId)

        return response.status(201).json({
            success: true,
            data: created,
            message: cod ? 'Cash on Delivery confirmed' : 'Order created; payment is pending',
        })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({
                success: false,
                error: { code: error.code, message: error.message },
            })
        }
        next(error)
    }
})

// ─── POST /orders/:id/pay — COD or non-prod simulation ────────────────────────

router.post('/:id/pay', async (request, response, next) => {
    try {
        const parsed = paySchema.safeParse(request.body)
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_PAYMENT', message: 'Invalid payment method' },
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
                error: { code: 'ALREADY_PAID', message: 'This order has already been processed' },
            })
        }

        const method = parsed.data.method
        if (method === 'COD') {
            if (!await isCodEnabled()) {
                return response.status(409).json({ success: false, error: { code: 'COD_UNAVAILABLE', message: 'Cash on delivery is temporarily unavailable.' } })
            }
            const payment = await dbCreatePayment({
                id: `pay_${crypto.randomUUID()}`,
                provider: 'COD',
                orderId: order.id,
                amount: order.total,
                currency: order.currency || 'INR',
                method: 'COD',
                status: 'PENDING_COD',
                reference: `COD-${order.number}`,
            })
            const updated = await dbUpdateOrderStatus(order.id, 'CONFIRMED', {
                note: 'Cash on Delivery confirmed',
            })
            return response.json({
                success: true,
                data: { order: updated, payment },
                message: 'Order confirmed with Cash on Delivery',
            })
        }

        // Never simulate successful online payments unless explicitly enabled in non-production
        if (env.NODE_ENV === 'production' || !env.ALLOW_SIMULATED_PAYMENTS) {
            return response.status(400).json({
                success: false,
                error: {
                    code: 'USE_RAZORPAY_CHECKOUT',
                    message: 'Online payments must complete server-side Razorpay verification (/api/v1/payments/razorpay/order & /verify)',
                },
            })
        }

        const payment = await dbCreatePayment({
            id: `pay_${crypto.randomUUID()}`,
            provider: 'DEV_SANDBOX',
            orderId: order.id,
            amount: order.total,
            currency: order.currency || 'INR',
            method,
            status: 'SUCCESS',
            reference: `DEV${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
            paidAt: new Date().toISOString(),
        })
        const updated = await dbUpdateOrderStatus(order.id, 'PAID', { note: `Dev payment (${method})` })

        return response.json({
            success: true,
            data: { order: updated, payment },
            message: 'Payment confirmed',
        })
    } catch (error) {
        next(error)
    }
})

// ─── POST /orders/:id/cancel — customer cancellation with atomic stock restore ──

router.post('/:id/cancel', async (request, response, next) => {
    try {
        const order = await dbFindOrder(request.params.id)
        if (!order || order.userId !== request.auth.userId) {
            return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        }
        if (!['PAYMENT_PENDING', 'CONFIRMED'].includes(order.status)) {
            return response.status(409).json({
                success: false,
                error: { code: 'CANNOT_CANCEL', message: 'Order cannot be cancelled at this fulfillment stage' },
            })
        }

        const prisma = await getPrisma()
        if (prisma) {
            const cancelled = await prisma.$transaction(async (tx) => {
                const claim = await tx.order.updateMany({
                    where: { id: order.id, userId: request.auth.userId, status: order.status },
                    data: { status: 'CANCELLED', statusHistory: [
                        ...(Array.isArray(order.statusHistory) ? order.statusHistory : []),
                        { status: 'CANCELLED', note: 'Cancelled by customer', timestamp: new Date().toISOString() },
                    ] },
                })
                if (!claim.count) return null
                for (const item of order.items || []) {
                    const product = await tx.product.findUnique({ where: { id: item.productId } })
                    if (product) {
                        if (item.variantId) {
                            const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } })
                            if (variant) {
                                await tx.productVariant.update({
                                    where: { id: variant.id },
                                    data: { stock: { increment: item.quantity } },
                                })
                                const activeVars = await tx.productVariant.findMany({
                                    where: { productId: product.id, status: 'ACTIVE' },
                                })
                                await tx.product.update({
                                    where: { id: product.id },
                                    data: { stock: activeVars.reduce((sum, v) => sum + Number(v.stock || 0), 0) },
                                })
                            } else {
                                await tx.product.update({
                                    where: { id: product.id },
                                    data: { stock: { increment: item.quantity } },
                                })
                            }
                        } else {
                            await tx.product.update({
                                where: { id: product.id },
                                data: { stock: { increment: item.quantity } },
                            })
                        }
                        await tx.inventoryTransaction.create({
                            data: {
                                productId: product.id,
                                delta: item.quantity,
                                previousStock: product.stock,
                                newStock: product.stock + item.quantity,
                                reason: 'ORDER_CANCELLED_RESTORE',
                                actorId: request.auth.userId,
                                referenceId: order.number,
                            },
                        })
                    }
                }
                if (order.payment && order.payment.status !== 'CAPTURED') {
                    await tx.payment.update({
                        where: { id: order.payment.id },
                        data: { status: 'CANCELLED' },
                    })
                }
                return tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } })
            }, { maxWait: 10_000, timeout: 25_000 })
            if (!cancelled) return response.status(409).json({ success: false, error: { code: 'CANNOT_CANCEL', message: 'Order status changed. Refresh your orders.' } })
            return response.json({ success: true, data: cancelled, message: 'Order cancelled and reserved stock restored' })
        } else {
            for (const item of order.items || []) {
                const product = findProductById(item.productId) || await findProduct(item.productId)
                if (product) {
                    if (item.variantId && Array.isArray(product.variants)) {
                        const targetVar = product.variants.find((v) => v.id === item.variantId)
                        if (targetVar) targetVar.stock += item.quantity
                        product.stock = product.variants
                            .filter((v) => (v.status || 'ACTIVE') === 'ACTIVE')
                            .reduce((sum, v) => sum + Number(v.stock || 0), 0)
                    } else {
                        product.stock += item.quantity
                    }
                }
            }
        }

        const updated = await dbUpdateOrderStatus(order.id, 'CANCELLED', { note: 'Cancelled by customer' })
        response.json({ success: true, data: updated, message: 'Order cancelled and reserved stock restored' })
    } catch (error) {
        next(error)
    }
})

// ─── GET /orders/my-orders & /orders/track/:number & /orders/:id ─────────────

router.get('/my-orders', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetUserOrders(request.auth.userId, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

router.get('/track/:orderNumber', async (request, response, next) => {
    try {
        const order = await dbFindOrder(request.params.orderNumber)
        const isAdmin = request.auth?.role === 'ADMIN' || request.auth?.role === 'SUPER_ADMIN'
        if (!order || (order.userId !== request.auth.userId && !isAdmin)) {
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

router.get('/:id', async (request, response, next) => {
    try {
        const order = await dbFindOrder(request.params.id)
        const isAdmin = request.auth?.role === 'ADMIN' || request.auth?.role === 'SUPER_ADMIN'
        if (!order || (order.userId !== request.auth.userId && !isAdmin)) {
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
