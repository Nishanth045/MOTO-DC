import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { requireAdmin } from '../middleware/auth.js'
import { getPrisma } from '../data/prisma.js'
import { recordAuditLog, getAuditLogs } from '../services/auditService.js'
import { revokeAllRefreshTokens } from '../services/auth.service.js'
import { getBikeBrands } from '../services/fitmentService.js'
import { refundRazorpayPayment } from '../services/paymentService.js'
import { HERO_SLIDE_IDS } from '../../../src/data/heroSlides.js'
import {
    dbAdjustInventory,
    dbCreateCategory,
    dbCreateCoupon,
    dbCreateProduct,
    dbDeleteCategory,
    dbDeleteFitment,
    dbDeleteProduct,
    dbFindOrder,
    dbFindProduct,
    dbGetAllReviews,
    dbGetCategories,
    dbGetCoupons,
    dbGetCustomerById,
    dbGetCustomers,
    dbGetFitments,
    dbGetHeroBanners,
    dbGetInventoryTransactions,
    dbGetOrders,
    dbGetPayments,
    dbGetProducts,
    dbGetStoreSettings,
    dbSaveStoreSettings,
    dbSetHeroBannerSlideImage,
    dbUpdateCategory,
    dbUpdateOrderStatus,
    dbUpdateProduct,
    dbUpdateReview,
    dbUpsertFitment,
    memPaymentMethods,
} from '../services/db.service.js'
import { coupons as memCoupons, users as memUsers } from '../data/store.js'

const router = Router()

// Strict server-side RBAC authorization: verified ADMIN or SUPER_ADMIN JWT only
router.use(requireAdmin)

const variantSchema = z.object({
    id: z.string().trim().optional(),
    sku: z.string().trim().max(64).optional().nullable(),
    label: z.string().trim().min(1).max(80),
    optionName: z.string().trim().min(1).max(40).optional(),
    attributes: z.record(z.any()).optional().nullable(),
    price: z.coerce.number().int().nonnegative(),
    stock: z.coerce.number().int().nonnegative(),
    isDefault: z.boolean().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).optional(),
})

const productSchema = z.object({
    name: z.string().trim().min(1).max(160).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    price: z.coerce.number().int().nonnegative().optional(),
    stock: z.coerce.number().int().nonnegative().optional(),
    lowStockThreshold: z.coerce.number().int().nonnegative().optional(),
    category: z.string().trim().min(1).optional(),
    categoryId: z.string().trim().optional(),
    sku: z.string().trim().max(64).optional().nullable(),
    description: z.string().trim().max(4000).optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).optional(),
    fitmentType: z.enum(['UNIVERSAL', 'VEHICLE_SPECIFIC', 'MULTI_VEHICLE']).optional(),
    image: z.string().trim().optional().nullable(),
    tag: z.string().trim().max(60).optional().nullable(),
    attributes: z.record(z.any()).optional().nullable(),
    compatibleBikes: z.array(z.any()).optional(),
    variants: z.array(variantSchema).optional(),
}).passthrough()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UPLOADS_ROOT = path.resolve(__dirname, '../../../uploads')
const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'products')
const BANNER_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'banners')

function detectImageExtension(buffer) {
    if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        return 'png'
    }
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'jpg'
    }
    if (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
        return 'webp'
    }
    return null
}

function resolveSafeUploadDiskPath(uploadUrl) {
    if (!uploadUrl || !String(uploadUrl).startsWith('/uploads/')) return null
    const rel = String(uploadUrl).replace(/^\/uploads\//, '').split(/[?#]/)[0]
    if (!rel || rel.includes('..')) return null
    const resolved = path.resolve(UPLOADS_ROOT, rel)
    if (!resolved.startsWith(`${UPLOADS_ROOT}${path.sep}`)) return null
    return resolved
}

function cleanupOrphanedBannerFile(previousImage, nextSlides = []) {
    if (!previousImage || !String(previousImage).startsWith('/uploads/banners/')) return
    const cleanPrev = String(previousImage).split(/[?#]/)[0]
    const stillUsed = nextSlides.some((s) => String(s.rawImage || '').split(/[?#]/)[0] === cleanPrev)
    if (stillUsed) return
    const diskPath = resolveSafeUploadDiskPath(cleanPrev)
    if (diskPath && fs.existsSync(diskPath)) {
        try { fs.unlinkSync(diskPath) } catch {}
    }
}

// ─── IMAGE UPLOAD ─────────────────────────────────────────────────────────────

router.post('/upload', express.json({ limit: '6mb' }), async (request, response, next) => {
    try {
        const parsed = z.object({
            filename: z.string().trim().min(1).max(160).optional(),
            contentType: z.string().trim().optional(),
            scope: z.enum(['product', 'hero-banner']).optional(),
            dataBase64: z.string().min(8),
        }).safeParse(request.body)

        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_UPLOAD', message: 'Valid base64 image payload is required' },
            })
        }

        const raw = parsed.data.dataBase64
        const dataUriMatch = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i)
        const mimeType = (dataUriMatch ? dataUriMatch[1] : parsed.data.contentType || '').toLowerCase()
        const b64Payload = dataUriMatch ? dataUriMatch[2] : raw

        const buf = Buffer.from(b64Payload, 'base64')
        if (!buf.length || buf.length > 4 * 1024 * 1024) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_IMAGE_SIZE', message: 'Image must be non-empty and 4 MB or smaller' },
            })
        }

        const ext = detectImageExtension(buf, mimeType)
        if (!ext) {
            return response.status(400).json({
                success: false,
                error: { code: 'UNSUPPORTED_IMAGE', message: 'Only valid PNG, JPEG, or WebP images are supported' },
            })
        }

        const isBanner = parsed.data.scope === 'hero-banner'
        const targetDir = isBanner ? BANNER_UPLOADS_DIR : PRODUCT_UPLOADS_DIR
        const prefix = isBanner ? 'banner' : 'prod'
        const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`
        const url = `/uploads/${isBanner ? 'banners' : 'products'}/${fileName}`
        const prisma = await getPrisma()
        if (prisma) {
            const contentType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
            await prisma.storeImage.create({ data: { url, contentType, data: buf } })
        } else {
            fs.mkdirSync(targetDir, { recursive: true })
            fs.writeFileSync(path.join(targetDir, fileName), buf)
        }

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: isBanner ? 'HERO_BANNER_IMAGE_UPLOADED' : 'PRODUCT_IMAGE_UPLOADED',
            resource: 'Upload',
            resourceId: fileName,
            details: { url, bytes: buf.length, scope: parsed.data.scope || 'product' },
        })

        response.status(201).json({ success: true, data: { url, filename: fileName, bytes: buf.length } })
    } catch (error) {
        next(error)
    }
})

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

router.get('/dashboard', async (request, response, next) => {
    try {
        const [{ items: activeProducts }, { items: customers }, { items: orderList }] = await Promise.all([
            dbGetProducts({ status: 'ALL', limit: 100 }),
            dbGetCustomers(request.userEmail, { limit: 100 }),
            dbGetOrders({ limit: 100 }),
        ])

        const lowStock = activeProducts.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= (p.lowStockThreshold ?? 5)).length
        const outOfStock = activeProducts.filter((p) => Number(p.stock) <= 0).length
        const nonCancelledOrders = orderList.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status))
        const totalSales = nonCancelledOrders.reduce((t, o) => t + (Number(o.total) || 0), 0)
        const pendingOrders = orderList.filter((o) => ['PAYMENT_PENDING', 'PAID', 'CONFIRMED', 'PROCESSING'].includes(o.status)).length
        const completedOrders = orderList.filter((o) => o.status === 'DELIVERED').length

        const todayStr = new Date().toISOString().split('T')[0]
        const todayList = nonCancelledOrders.filter((o) => String(o.createdAt || '').startsWith(todayStr))
        const todayOrders = todayList.length
        const todayRevenue = todayList.reduce((t, o) => t + (Number(o.total) || 0), 0)

        response.json({
            success: true,
            data: {
                totalUsers: customers.length,
                registeredCustomers: customers.length,
                totalProducts: activeProducts.length,
                lowStockProducts: lowStock,
                outOfStockProducts: outOfStock,
                todayOrders,
                todayRevenue,
                totalSales,
                monthlyRevenue: totalSales,
                pendingOrders,
                completedOrders,
                metrics: {
                    products: activeProducts.length,
                    stock: activeProducts.reduce((t, p) => t + (Number(p.stock) || 0), 0),
                    inventoryValue: activeProducts.reduce((t, p) => t + ((Number(p.price) || 0) * (Number(p.stock) || 0)), 0),
                    lowStock,
                    customers: customers.length,
                    totalSales,
                },
                recentOrders: orderList.slice(0, 8),
                recentCustomers: customers.slice(0, 8),
            },
        })
    } catch (error) { next(error) }
})

// ─── PRODUCTS CRUD ────────────────────────────────────────────────────────────

router.get('/products', async (request, response, next) => {
    try {
        const { page, limit, search, category, status } = request.query
        const result = await dbGetProducts({ page, limit, search, category, status: status || 'ALL' })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.post('/products', async (request, response, next) => {
    try {
        const parsed = productSchema.safeParse(request.body)
        if (!parsed.success || !parsed.data.name || !parsed.data.brand || parsed.data.price === undefined || parsed.data.stock === undefined) {
            return response.status(400).json({ success: false, error: { code: 'INVALID_PRODUCT', message: 'Name, brand, price, and stock are required' } })
        }
        const product = await dbCreateProduct(parsed.data, request.auth.userId)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'PRODUCT_CREATED',
            resource: 'Product',
            resourceId: product.id,
            details: { name: product.name, price: product.price, stock: product.stock },
        })
        response.status(201).json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.put('/products/:id', async (request, response, next) => {
    try {
        const parsed = productSchema.safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_PRODUCT', message: 'Product data is invalid' } })
        const existing = await dbFindProduct(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const product = await dbUpdateProduct(request.params.id, parsed.data, request.auth.userId)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'PRODUCT_UPDATED',
            resource: 'Product',
            resourceId: request.params.id,
        })
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.patch('/products/:id/stock', async (request, response, next) => {
    try {
        const rawStock = request.body?.stock ?? request.body?.stock_quantity
        const parsed = z.coerce.number().int().nonnegative().safeParse(rawStock)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STOCK', message: 'Valid non-negative stock is required' } })
        const result = await dbAdjustInventory({
            productId: request.params.id,
            newStock: parsed.data,
            reason: request.body?.reason || 'ADMIN_STOCK_UPDATE',
            actorId: request.auth.userId,
        })
        if (!result) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'INVENTORY_ADJUSTED',
            resource: 'Product',
            resourceId: request.params.id,
            details: { newStock: parsed.data },
        })
        response.json({ success: true, data: result.product })
    } catch (error) { next(error) }
})

router.patch('/products/:id/status', async (request, response, next) => {
    try {
        const parsed = z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Valid status is required' } })
        const product = await dbUpdateProduct(request.params.id, { status: parsed.data.status }, request.auth.userId)
        if (!product) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.delete('/products/:id', async (request, response, next) => {
    try {
        const existing = await dbFindProduct(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const product = await dbDeleteProduct(request.params.id)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'PRODUCT_SOFT_DELETED',
            resource: 'Product',
            resourceId: request.params.id,
        })
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

// ─── CATEGORIES CRUD ──────────────────────────────────────────────────────────

router.get('/categories', async (_request, response, next) => {
    try {
        const items = await dbGetCategories()
        response.json({ success: true, data: items })
    } catch (error) { next(error) }
})

router.post('/categories', async (request, response, next) => {
    try {
        const parsed = z.object({
            name: z.string().trim().min(2).max(80),
            slug: z.string().trim().max(80).optional(),
            description: z.string().trim().max(400).optional(),
            image: z.string().trim().optional(),
            sortOrder: z.coerce.number().int().optional(),
        }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_CATEGORY', message: parsed.error.issues[0].message } })
        const category = await dbCreateCategory(parsed.data)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'CATEGORY_CREATED',
            resource: 'Category',
            resourceId: category.id,
        })
        response.status(201).json({ success: true, data: category })
    } catch (error) { next(error) }
})

router.put('/categories/:id', async (request, response, next) => {
    try {
        const parsed = z.object({
            name: z.string().trim().min(2).max(80).optional(),
            slug: z.string().trim().max(80).optional(),
            description: z.string().trim().max(400).optional(),
            image: z.string().trim().optional(),
            sortOrder: z.coerce.number().int().optional(),
        }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_CATEGORY', message: parsed.error.issues[0].message } })
        const category = await dbUpdateCategory(request.params.id, parsed.data)
        response.json({ success: true, data: category })
    } catch (error) { next(error) }
})

router.delete('/categories/:id', async (request, response, next) => {
    try {
        const deleted = await dbDeleteCategory(request.params.id)
        response.json({ success: true, data: deleted })
    } catch (error) { next(error) }
})

// ─── INVENTORY ────────────────────────────────────────────────────────────────

router.get('/inventory', async (_request, response, next) => {
    try {
        const [{ items: activeProducts }, transactions] = await Promise.all([
            dbGetProducts({ status: 'ALL', limit: 100 }),
            dbGetInventoryTransactions({ limit: 50 }),
        ])
        const lowStock = activeProducts.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= (p.lowStockThreshold ?? 5))
        const outOfStock = activeProducts.filter((p) => Number(p.stock) <= 0)
        const healthyStock = activeProducts.filter((p) => Number(p.stock) > (p.lowStockThreshold ?? 5))
        const totalValuation = activeProducts.reduce((t, p) => t + ((Number(p.price) || 0) * (Number(p.stock) || 0)), 0)

        response.json({
            success: true,
            data: {
                totalSKUs: activeProducts.length,
                healthyCount: healthyStock.length,
                lowStockCount: lowStock.length,
                outOfStockCount: outOfStock.length,
                valuation: totalValuation,
                items: activeProducts,
                transactions,
            },
        })
    } catch (error) { next(error) }
})

router.get('/inventory/transactions', async (request, response, next) => {
    try {
        const transactions = await dbGetInventoryTransactions({ limit: request.query.limit })
        response.json({ success: true, data: transactions })
    } catch (error) { next(error) }
})

router.post('/inventory/adjust', async (request, response, next) => {
    try {
        const parsed = z.object({
            productId: z.string().min(1),
            variantId: z.string().min(1).optional().nullable(),
            newStock: z.coerce.number().int().nonnegative().optional(),
            delta: z.coerce.number().int().optional(),
            reason: z.string().trim().max(160).optional(),
        }).refine((d) => d.newStock !== undefined || d.delta !== undefined, {
            message: 'Provide newStock or delta',
        }).safeParse(request.body)

        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ADJUSTMENT', message: parsed.error.issues[0].message } })

        const result = await dbAdjustInventory({
            productId: parsed.data.productId,
            variantId: parsed.data.variantId ?? null,
            newStock: parsed.data.newStock,
            delta: parsed.data.delta,
            reason: parsed.data.reason || 'MANUAL_ADJUSTMENT',
            actorId: request.auth.userId,
        })
        if (!result) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'INVENTORY_ADJUSTED',
            resource: 'Product',
            resourceId: parsed.data.productId,
            details: { newStock: result.product.stock, reason: parsed.data.reason || 'MANUAL_ADJUSTMENT' },
        })

        response.json({
            success: true,
            message: `Stock updated for ${result.product.name} to ${result.product.stock}`,
            data: result,
        })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
        }
        next(error)
    }
})

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────

router.get('/customers', async (request, response, next) => {
    try {
        const { page, limit, search } = request.query
        const result = await dbGetCustomers(request.userEmail, { page, limit, search })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.get('/customers/:id', async (request, response, next) => {
    try {
        const customer = await dbGetCustomerById(request.params.id)
        if (!customer) return response.status(404).json({ success: false, error: { code: 'CUSTOMER_NOT_FOUND', message: 'Customer not found' } })
        response.json({ success: true, data: customer })
    } catch (error) { next(error) }
})

router.patch('/customers/:id/status', async (request, response, next) => {
    try {
        const parsed = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Status must be ACTIVE, SUSPENDED, or INACTIVE' } })

        const prisma = await getPrisma()
        if (prisma) {
            await prisma.user.update({ where: { id: request.params.id }, data: { status: parsed.data.status } })
        } else {
            const u = [...memUsers.values()].find((item) => item.id === request.params.id)
            if (u) u.status = parsed.data.status
        }

        if (parsed.data.status === 'SUSPENDED') {
            await revokeAllRefreshTokens(request.params.id)
        }

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'CUSTOMER_STATUS_UPDATED',
            resource: 'User',
            resourceId: request.params.id,
            details: { status: parsed.data.status },
        })
        response.json({ success: true, message: `Customer status updated to ${parsed.data.status}` })
    } catch (error) { next(error) }
})

router.patch('/customers/:id/role', async (request, response, next) => {
    try {
        const parsed = z.object({ role: z.enum(['CUSTOMER', 'ADMIN', 'SUPER_ADMIN', 'MANAGER']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ROLE', message: 'Invalid role' } })

        const prisma = await getPrisma()
        if (prisma) {
            await prisma.user.update({ where: { id: request.params.id }, data: { role: parsed.data.role } })
        } else {
            const u = [...memUsers.values()].find((item) => item.id === request.params.id)
            if (u) u.role = parsed.data.role
        }

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'CUSTOMER_ROLE_UPDATED',
            resource: 'User',
            resourceId: request.params.id,
            details: { role: parsed.data.role },
        })
        response.json({ success: true, message: `Customer role updated to ${parsed.data.role}` })
    } catch (error) { next(error) }
})

// ─── ORDERS ───────────────────────────────────────────────────────────────────

router.get('/orders', async (request, response, next) => {
    try {
        const { page, limit, status, search } = request.query
        const result = await dbGetOrders({ page, limit, status, search })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.get('/orders/:id', async (request, response, next) => {
    try {
        const order = await dbFindOrder(request.params.id)
        if (!order) return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        response.json({ success: true, data: order })
    } catch (error) { next(error) }
})

async function handleOrderStatusUpdate(request, response, next) {
    try {
        const parsed = z.object({
            status: z.enum(['PAYMENT_PENDING', 'PAID', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
            trackingNumber: z.string().trim().max(80).optional(),
            carrier: z.string().trim().max(80).optional(),
            note: z.string().trim().max(240).optional(),
        }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ORDER_STATUS', message: 'Order status is invalid' } })
        const order = await dbUpdateOrderStatus(request.params.id, parsed.data.status, {
            trackingNumber: parsed.data.trackingNumber,
            carrier: parsed.data.carrier,
            note: parsed.data.note,
        })
        if (!order) return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'ORDER_STATUS_UPDATED',
            resource: 'Order',
            resourceId: order.id,
            details: { status: parsed.data.status, trackingNumber: parsed.data.trackingNumber },
        })
        response.json({ success: true, data: order })
    } catch (error) { next(error) }
}

router.put('/orders/:id/status', handleOrderStatusUpdate)
router.patch('/orders/:id/status', handleOrderStatusUpdate)

router.post('/orders/:id/refund', async (request, response, next) => {
    try {
        const existing = await dbFindOrder(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        if (existing.status === 'REFUNDED' || existing.status === 'CANCELLED') {
            return response.status(409).json({
                success: false,
                error: { code: 'ALREADY_CLOSED', message: `Order is already ${existing.status.toLowerCase()}` },
            })
        }

        const reason = String(request.body?.reason || 'Refunded by admin').trim()
        let gatewayRefund = null
        if (
            existing.payment?.provider === 'RAZORPAY' &&
            existing.payment?.providerPaymentId &&
            existing.payment?.status === 'CAPTURED'
        ) {
            gatewayRefund = await refundRazorpayPayment({
                paymentId: existing.payment.providerPaymentId,
                amountPaise: existing.total * 100,
                reason,
            })
        }

        const prisma = await getPrisma()
        if (prisma) {
            await prisma.$transaction(async (tx) => {
                for (const item of existing.items || []) {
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
                                reason: 'ORDER_REFUND_RESTORE',
                                actorId: request.auth.userId,
                                referenceId: existing.number,
                            },
                        })
                    }
                }
                if (existing.payment) {
                    await tx.payment.update({
                        where: { id: existing.payment.id },
                        data: {
                            status: 'REFUNDED',
                            ...(gatewayRefund ? { rawPayload: gatewayRefund } : {}),
                        },
                    })
                }
            }, { maxWait: 10_000, timeout: 25_000 })
        } else {
            for (const item of existing.items || []) {
                const prod = await dbFindProduct(item.productId)
                if (prod) {
                    await dbAdjustInventory({
                        productId: prod.id,
                        newStock: Number(prod.stock || 0) + Number(item.quantity || 0),
                        reason: 'ORDER_REFUND_RESTORE',
                        actorId: request.auth.userId,
                        referenceId: existing.number,
                    })
                }
            }
            if (existing.payment) {
                existing.payment.status = 'REFUNDED'
            }
        }

        const order = await dbUpdateOrderStatus(existing.id, 'REFUNDED', {
            note: gatewayRefund ? `${reason} (Razorpay refund ${gatewayRefund.refundId})` : reason,
        })
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'ORDER_REFUNDED',
            resource: 'Order',
            resourceId: existing.id,
            details: { reason, gatewayRefundId: gatewayRefund?.refundId || null },
        })
        response.json({ success: true, message: 'Order refund recorded', data: order, gatewayRefund })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({
                success: false,
                error: { code: error.code || 'REFUND_FAILED', message: error.message },
            })
        }
        next(error)
    }
})

// ─── BIKE FITMENT ─────────────────────────────────────────────────────────────

router.get('/brands', async (_request, response, next) => {
    try {
        const brands = await getBikeBrands()
        response.json({ success: true, data: brands })
    } catch (error) { next(error) }
})

router.get('/fitment', async (request, response, next) => {
    try {
        const [brands, fitments] = await Promise.all([
            getBikeBrands(),
            dbGetFitments({ productId: request.query.productId, bikeModelId: request.query.bikeModelId }),
        ])
        response.json({ success: true, data: { brands, fitments } })
    } catch (error) { next(error) }
})

router.post('/fitment', async (request, response, next) => {
    try {
        const parsed = z.object({
            productId: z.string().min(1),
            bikeModelId: z.string().optional(),
            brandName: z.string().optional(),
            modelName: z.string().optional(),
            yearFrom: z.coerce.number().int().optional().nullable(),
            yearTo: z.coerce.number().int().optional().nullable(),
            variant: z.string().trim().max(80).optional(),
            notes: z.string().trim().max(240).optional(),
        }).safeParse(request.body)
        if (!parsed.success || (!parsed.data.bikeModelId && !parsed.data.modelName)) {
            return response.status(400).json({ success: false, error: { code: 'INVALID_FITMENT', message: 'productId and motorcycle model are required' } })
        }
        const created = await dbUpsertFitment(parsed.data)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'FITMENT_UPSERTED',
            resource: 'ProductFitment',
            resourceId: created?.id,
            details: parsed.data,
        })
        response.status(201).json({ success: true, data: created })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
        }
        next(error)
    }
})

router.delete('/fitment/:id', async (request, response, next) => {
    try {
        const deleted = await dbDeleteFitment(request.params.id)
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'FITMENT_DELETED',
            resource: 'ProductFitment',
            resourceId: request.params.id,
        })
        response.json({ success: true, data: deleted })
    } catch (error) { next(error) }
})

// ─── REPORTS & ANALYTICS ──────────────────────────────────────────────────────

router.get('/analytics', async (_request, response, next) => {
    try {
        const { items: orderList } = await dbGetOrders({ limit: 100 })
        const { items: paymentList } = await dbGetPayments({ limit: 100 })

        const activeOrders = orderList.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status))
        const sales = activeOrders.reduce((t, o) => t + (Number(o.total) || 0), 0)
        const byStatus = orderList.reduce((acc, o) => {
            const st = o.status || 'PAYMENT_PENDING'
            acc[st] = (acc[st] || 0) + 1
            return acc
        }, {})

        // Build real daily revenue series from stored orders
        const dailyMap = new Map()
        for (const order of activeOrders) {
            const day = String(order.createdAt instanceof Date ? order.createdAt.toISOString() : order.createdAt || '').slice(0, 10)
            if (!day) continue
            const prev = dailyMap.get(day) || { date: day, orders: 0, revenue: 0 }
            prev.orders += 1
            prev.revenue += Number(order.total) || 0
            dailyMap.set(day, prev)
        }
        const dailyTrend = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date))

        const paymentBreakdown = paymentList.reduce((acc, p) => {
            const k = p.provider || p.method || 'OTHER'
            if (!acc[k]) acc[k] = { method: k, count: 0, amount: 0 }
            acc[k].count += 1
            acc[k].amount += Number(p.amount) || 0
            return acc
        }, {})

        response.json({
            success: true,
            data: {
                sales,
                orders: orderList.length,
                byStatus,
                dailyTrend,
                paymentBreakdown: Object.values(paymentBreakdown),
            },
        })
    } catch (error) { next(error) }
})

router.get('/reports', async (_request, response, next) => {
    try {
        const [{ items: orderList }, { items: productList }, { items: customerList }] = await Promise.all([
            dbGetOrders({ limit: 100 }),
            dbGetProducts({ status: 'ALL', limit: 100 }),
            dbGetCustomers(null, { limit: 100 }),
        ])
        const activeOrders = orderList.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status))
        const totalSales = activeOrders.reduce((t, o) => t + (Number(o.total) || 0), 0)

        const categoryMap = new Map()
        for (const p of productList) {
            const cat = p.categoryName || p.category || 'Uncategorized'
            const prev = categoryMap.get(cat) || { category: cat, productCount: 0, stockUnits: 0, inventoryValue: 0 }
            prev.productCount += 1
            prev.stockUnits += Number(p.stock) || 0
            prev.inventoryValue += (Number(p.price) || 0) * (Number(p.stock) || 0)
            categoryMap.set(cat, prev)
        }

        response.json({
            success: true,
            data: {
                salesVolume: totalSales,
                totalOrders: orderList.length,
                activeOrdersCount: activeOrders.length,
                averageOrderValue: activeOrders.length > 0 ? Math.round(totalSales / activeOrders.length) : 0,
                totalProducts: productList.length,
                totalCustomers: customerList.length,
                categoryBreakdown: [...categoryMap.values()],
                recentOrders: orderList.slice(0, 15),
                reportedAt: new Date().toISOString(),
            },
        })
    } catch (error) { next(error) }
})

// ─── PAYMENTS, REVIEWS, COUPONS, AUDIT LOGS & SETTINGS ───────────────────────

router.get('/payments', async (request, response, next) => {
    try {
        const data = await dbGetPayments({ page: request.query.page, limit: request.query.limit })
        response.json({ success: true, data })
    } catch (error) { next(error) }
})

async function loadPersistedPaymentMethods() {
    const saved = await dbGetStoreSettings('payment_methods').catch(() => null)
    if (Array.isArray(saved?.items) && saved.items.length > 0) {
        return saved.items
    }
    return [...memPaymentMethods.values()]
}

router.get('/payment-methods', async (_request, response, next) => {
    try {
        const items = await loadPersistedPaymentMethods()
        response.json({ success: true, data: { items, total: items.length } })
    } catch (error) { next(error) }
})

router.post('/payment-methods', async (request, response, next) => {
    try {
        const parsed = z.object({ name: z.string().trim().min(2).max(60), type: z.enum(['COD', 'UPI', 'CARD', 'NET_BANKING', 'RAZORPAY']), enabled: z.boolean().default(true) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_PAYMENT_METHOD', message: parsed.error.issues[0].message } })
        const method = { id: `payment_${Date.now()}`, ...parsed.data }
        const items = [...await loadPersistedPaymentMethods(), method]
        await dbSaveStoreSettings('payment_methods', { items })
        response.status(201).json({ success: true, data: method })
    } catch (error) { next(error) }
})

router.patch('/payment-methods/:id/toggle', async (request, response, next) => {
    try {
        const items = await loadPersistedPaymentMethods()
        const target = items.find((m) => m.id === request.params.id)
        if (!target) {
            return response.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Payment method not found' } })
        }
        target.enabled = !target.enabled
        await dbSaveStoreSettings('payment_methods', { items })
        return response.json({ success: true, data: target })
    } catch (error) { next(error) }
})

router.get('/reviews', async (request, response, next) => {
    try {
        const data = await dbGetAllReviews({ page: request.query.page, limit: request.query.limit })
        response.json({ success: true, data })
    } catch (error) { next(error) }
})

router.patch('/reviews/:id', async (request, response, next) => {
    try {
        const parsed = z.object({ approved: z.boolean() }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: 'approved boolean required' } })
        const updated = await dbUpdateReview(request.params.id, { approved: parsed.data.approved })
        if (!updated) return response.status(404).json({ success: false, error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' } })
        response.json({ success: true, data: updated })
    } catch (error) { next(error) }
})

router.get('/coupons', async (_request, response, next) => {
    try {
        const items = await dbGetCoupons()
        response.json({ success: true, data: { items, total: items.length } })
    } catch (error) { next(error) }
})

router.post('/coupons', async (request, response, next) => {
    try {
        const parsed = z.object({ code: z.string().trim().min(3).max(32), discountType: z.enum(['PERCENT', 'FIXED']), discountValue: z.coerce.number().int().positive(), expiresAt: z.string().datetime().optional() }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_COUPON', message: parsed.error.issues[0].message } })
        const coupon = await dbCreateCoupon(parsed.data)
        response.status(201).json({ success: true, data: coupon })
    } catch (error) { next(error) }
})

router.patch('/coupons/:id/toggle', async (request, response, next) => {
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const c = await prisma.coupon.findUnique({ where: { id: request.params.id } })
            if (!c) return response.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coupon not found' } })
            const updated = await prisma.coupon.update({ where: { id: c.id }, data: { active: !c.active } })
            return response.json({ success: true, data: updated })
        }
        const mem = [...memCoupons.values()].find((c) => c.id === request.params.id)
        if (!mem) return response.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coupon not found' } })
        mem.active = !mem.active
        response.json({ success: true, data: mem })
    } catch (error) { next(error) }
})

router.get('/audit-logs', async (request, response, next) => {
    try {
        const logs = await getAuditLogs({ page: request.query.page, limit: request.query.limit, action: request.query.action, resource: request.query.resource })
        response.json({ success: true, data: logs })
    } catch (error) { next(error) }
})

router.get('/settings', async (request, response, next) => {
    try {
        const saved = await dbGetStoreSettings('general')
        response.json({
            success: true,
            data: {
                storeName: 'Moto DC Pitshop',
                currency: 'INR',
                freeShippingThreshold: 3000,
                shippingFee: 150,
                taxRatePercent: 18,
                maintenanceMode: false,
                twoFactorAuth: true,
                ...saved,
                adminEmail: request.userEmail,
                role: request.userRole,
            },
        })
    } catch (error) { next(error) }
})

router.put('/settings', async (request, response, next) => {
    try {
        const saved = await dbSaveStoreSettings('general', request.body || {})
        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'SETTINGS_UPDATED',
            resource: 'StoreSetting',
            details: saved,
        })
        response.json({ success: true, message: 'Settings saved successfully', data: saved })
    } catch (error) { next(error) }
})

// ─── HOMEPAGE HERO BANNERS (IMAGE-ONLY OVERRIDES) ──────────────────────────────

router.get('/hero-banners', async (_request, response, next) => {
    try {
        const slides = await dbGetHeroBanners()
        response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
        response.setHeader('Pragma', 'no-cache')
        response.setHeader('Expires', '0')
        response.json({ success: true, data: { slides } })
    } catch (error) { next(error) }
})

router.put('/hero-banners/:slideId', async (request, response, next) => {
    try {
        const slideId = String(request.params.slideId || '').trim()
        if (!HERO_SLIDE_IDS.includes(slideId)) {
            return response.status(404).json({
                success: false,
                error: { code: 'SLIDE_NOT_FOUND', message: 'Homepage banner slide not found' },
            })
        }

        const parsed = z.object({
            image: z.string().trim().min(1).max(500).optional(),
            resetToDefault: z.boolean().optional(),
        }).safeParse(request.body || {})

        if (!parsed.success || (!parsed.data.resetToDefault && !parsed.data.image)) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_BANNER_IMAGE', message: 'Provide a valid replacement image or resetToDefault' },
            })
        }

        let targetImage = null
        if (!parsed.data.resetToDefault) {
            const candidate = parsed.data.image.split('?')[0]
            const isLocalBanner = /^\/uploads\/(banners|products)\/[a-zA-Z0-9._-]+$/.test(candidate)
            const isBundledAsset = /^\/luxury_(touring|armor|superbike)\.jpg$/.test(candidate)
            let isSafeHttps = false
            if (!isLocalBanner && !isBundledAsset) {
                try {
                    const u = new URL(parsed.data.image)
                    isSafeHttps = u.protocol === 'https:'
                } catch {}
            }
            if (!isLocalBanner && !isBundledAsset && !isSafeHttps) {
                return response.status(400).json({
                    success: false,
                    error: { code: 'INVALID_BANNER_IMAGE', message: 'Banner image must be a verified upload or HTTPS URL' },
                })
            }
            if (isLocalBanner) {
                const diskPath = resolveSafeUploadDiskPath(candidate)
                const prisma = await getPrisma()
                const stored = prisma && await prisma.storeImage.findUnique({ where: { url: candidate }, select: { url: true } })
                if (!stored && (!diskPath || !fs.existsSync(diskPath))) {
                    return response.status(400).json({
                        success: false,
                        error: { code: 'UPLOAD_FILE_MISSING', message: 'Uploaded banner image file could not be found' },
                    })
                }
            }
            targetImage = isLocalBanner || isBundledAsset ? candidate : parsed.data.image
        }

        const { slides, updatedSlide, previousImage } = await dbSetHeroBannerSlideImage(slideId, targetImage)
        cleanupOrphanedBannerFile(previousImage, slides)

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: parsed.data.resetToDefault ? 'HERO_BANNER_RESET' : 'HERO_BANNER_UPDATED',
            resource: 'HeroBanner',
            resourceId: slideId,
            details: { image: updatedSlide?.image },
        })

        response.json({
            success: true,
            message: parsed.data.resetToDefault
                ? 'Banner image restored to default'
                : 'Homepage banner image saved',
            data: { slide: updatedSlide, slides },
        })
    } catch (error) { next(error) }
})

router.delete('/hero-banners/:slideId', async (request, response, next) => {
    try {
        const slideId = String(request.params.slideId || '').trim()
        if (!HERO_SLIDE_IDS.includes(slideId)) {
            return response.status(404).json({
                success: false,
                error: { code: 'SLIDE_NOT_FOUND', message: 'Homepage banner slide not found' },
            })
        }
        const { slides, updatedSlide, previousImage } = await dbSetHeroBannerSlideImage(slideId, null)
        cleanupOrphanedBannerFile(previousImage, slides)

        await recordAuditLog({
            actorId: request.auth.userId,
            actorEmail: request.userEmail,
            action: 'HERO_BANNER_RESET',
            resource: 'HeroBanner',
            resourceId: slideId,
            details: { image: updatedSlide?.image },
        })

        response.json({
            success: true,
            message: 'Homepage banner image restored to default',
            data: { slide: updatedSlide, slides },
        })
    } catch (error) { next(error) }
})

export default router
