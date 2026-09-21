/**
 * db.service.js — transparent data-access layer
 *
 * All route handlers call these functions instead of touching store.js or
 * Prisma directly.  When USE_DATABASE=true and a Prisma client is available
 * the calls go to PostgreSQL; otherwise they fall back to the in-memory store
 * so local development and tests continue to work with no database.
 *
 * Scalability additions:
 *   - dbGetProducts supports cursor-based pagination (page + limit).
 *   - dbGetUserOrders supports pagination.
 *   - All list queries have sensible default limits to prevent unbounded scans.
 */

import { getPrisma } from '../data/prisma.js'
import { products as memProducts, orders as memOrders, users as memUsers, payments as memPayments, reviews as memReviews } from '../data/store.js'

// ─── helpers ─────────────────────────────────────────────────────────────────

async function prismaOrNull() {
    try { return await getPrisma() } catch { return null }
}

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

function parsePagination(page, limit) {
    const p = Math.max(1, parseInt(page, 10) || 1)
    const l = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(limit, 10) || DEFAULT_PAGE_SIZE))
    return { page: p, limit: l, skip: (p - 1) * l }
}

// ─── products ─────────────────────────────────────────────────────────────────

export async function dbGetProducts({ category, company, model, search, page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = { isDeleted: false }
        if (category) where.category = { slug: category }
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { brand: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
            ]
        }
        // Note: Real DB filtering by company/model requires relation implementation (not covering here, this is mainly for the mock store)

        const [items, total] = await Promise.all([
            prisma.product.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
                include: { images: true, category: true },
            }),
            prisma.product.count({ where }),
        ])

        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    // In-memory fallback (no pagination — dev only)
    const filtered = memProducts.filter((product) => !product.isDeleted).filter((product) => {
        const matchCat = !category || product.category === category
        const hay = `${product.name} ${product.brand}`.toLowerCase()
        const matchSearch = !search || hay.includes(String(search).toLowerCase())
        
        // Bike compatibility matching
        let matchBike = true
        if (company || model) {
            if (!product.compatibleBikes || !Array.isArray(product.compatibleBikes)) {
                matchBike = false
            } else {
                matchBike = product.compatibleBikes.some(b => {
                    const matchCompany = !company || b.company.toLowerCase() === company.toLowerCase()
                    const matchModel = !model || b.model.toLowerCase().includes(model.toLowerCase())
                    return matchCompany && matchModel
                })
            }
        }

        return matchCat && matchSearch && matchBike
    })
    return { items: filtered, total: filtered.length, page: 1, limit: filtered.length, totalPages: 1 }
}

export async function dbFindProduct(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.product.findFirst({
            where: { id, isDeleted: false },
            include: { images: true, category: true },
        })
    }
    return memProducts.find((p) => p.id === id && !p.isDeleted) || null
}

export async function dbCreateProduct(data) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.product.create({ data: { ...data, currency: 'INR', isDeleted: false } })
    }
    const product = { id: `prod_${Date.now()}`, currency: 'INR', isDeleted: false, deletedAt: null, ...data }
    memProducts.push(product)
    return product
}

export async function dbUpdateProduct(id, data) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.product.update({ where: { id }, data })
    }
    const product = memProducts.find((p) => p.id === id && !p.isDeleted)
    if (!product) return null
    Object.assign(product, data)
    return product
}

export async function dbDeleteProduct(id) {
    const prisma = await prismaOrNull()
    const now = new Date().toISOString()
    if (prisma) {
        return prisma.product.update({ where: { id }, data: { isDeleted: true, deletedAt: now } })
    }
    const product = memProducts.find((p) => p.id === id && !p.isDeleted)
    if (!product) return null
    product.isDeleted = true
    product.deletedAt = now
    return product
}

// ─── orders ───────────────────────────────────────────────────────────────────

export async function dbGetOrders({ page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const [items, total] = await Promise.all([
            prisma.order.findMany({
                include: { items: { include: { product: { select: { id: true, name: true, brand: true } } } } },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.order.count(),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    const all = [...memOrders.values()]
    return { items: all, total: all.length, page: 1, limit: all.length, totalPages: 1 }
}

export async function dbGetUserOrders(userId, { page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const [items, total] = await Promise.all([
            prisma.order.findMany({
                where: { userId },
                include: { items: { include: { product: { select: { id: true, name: true, brand: true } } } } },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.order.count({ where: { userId } }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    const all = [...memOrders.values()].filter((o) => o.userId === userId)
    return { items: all, total: all.length, page: 1, limit: all.length, totalPages: 1 }
}

export async function dbFindOrder(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.order.findUnique({
            where: { id },
            include: {
                items: { include: { product: { select: { id: true, name: true, brand: true } } } },
                payment: true,
            },
        })
    }
    return memOrders.get(id) || null
}

export async function dbCreateOrder(order) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const { items, ...rest } = order
        return prisma.order.create({
            data: {
                ...rest,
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
    }
    memOrders.set(order.id, order)
    return order
}

export async function dbUpdateOrderStatus(id, status) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.order.update({ where: { id }, data: { status } })
    }
    const order = memOrders.get(id)
    if (!order) return null
    order.status = status
    return order
}

// ─── payments ─────────────────────────────────────────────────────────────────

export async function dbCreatePayment(payment) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.payment.create({
            data: {
                id: payment.id,
                provider: payment.provider || 'SIMULATED',
                amount: payment.amount,
                currency: payment.currency,
                status: payment.status,
                orderId: payment.orderId,
            },
        })
    }
    memPayments.set(payment.id, payment)
    return payment
}

// ─── customers ────────────────────────────────────────────────────────────────

export async function dbGetCustomers(excludeEmail, { page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = excludeEmail ? { email: { not: excludeEmail } } : {}
        const [items, total] = await Promise.all([
            prisma.user.findMany({
                where,
                select: { id: true, email: true, name: true, phone: true, role: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.user.count({ where }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    const all = [...memUsers.values()]
        .filter((u) => u.email !== excludeEmail)
        .map(({ id, email, phone, name, createdAt }) => ({ id, email, phone, name, createdAt }))
    return { items: all, total: all.length, page: 1, limit: all.length, totalPages: 1 }
}

// ─── reviews ──────────────────────────────────────────────────────────────────

export async function dbGetProductReviews(productId, { page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = { productId, approved: true }
        const [items, total] = await Promise.all([
            prisma.review.findMany({
                where,
                include: { user: { select: { id: true, name: true } } },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.review.count({ where }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    const all = [...memReviews.values()]
        .filter((r) => r.productId === productId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return { items: all, total: all.length, page: 1, limit: all.length, totalPages: 1 }
}

export async function dbGetUserReviews(userId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findMany({
            where: { userId },
            include: { product: { select: { id: true, name: true, brand: true } } },
            orderBy: { createdAt: 'desc' },
        })
    }
    return [...memReviews.values()]
        .filter((r) => r.userId === userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export async function dbFindReview(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findUnique({ where: { id } })
    }
    return memReviews.get(id) || null
}

export async function dbFindUserProductReview(userId, productId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findFirst({ where: { userId, productId } })
    }
    return [...memReviews.values()].find((r) => r.userId === userId && r.productId === productId) || null
}

export async function dbHasPurchasedProduct(userId, productId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const orderItem = await prisma.orderItem.findFirst({
            where: {
                productId,
                order: { userId, status: { not: 'CANCELLED' } },
            },
        })
        return Boolean(orderItem)
    }
    const userOrders = [...memOrders.values()].filter((o) => o.userId === userId && o.status !== 'CANCELLED')
    return userOrders.some(
        (order) =>
            Array.isArray(order.items) &&
            order.items.some((item) => item.productId === productId || item.product?.id === productId)
    )
}

export async function dbCreateReview(review) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.create({ data: review })
    }
    memReviews.set(review.id, review)
    return review
}

export async function dbUpdateReview(id, data) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.update({ where: { id }, data })
    }
    const review = memReviews.get(id)
    if (!review) return null
    Object.assign(review, data, { updatedAt: new Date().toISOString() })
    return review
}

export async function dbDeleteReview(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.delete({ where: { id } })
    }
    const review = memReviews.get(id)
    if (!review) return null
    memReviews.delete(id)
    return review
}
