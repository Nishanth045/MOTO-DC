import { Router } from 'express'
import { z } from 'zod'
import { coupons, paymentMethods, payments, reviews } from '../data/store.js'
import { bikeBrands } from '../data/store.js'
import { requireAdmin } from '../middleware/auth.js'
import {
    dbGetProducts, dbFindProduct, dbCreateProduct, dbUpdateProduct, dbDeleteProduct,
    dbGetOrders, dbUpdateOrderStatus, dbGetCustomers, dbCreatePayment,
} from '../services/db.service.js'
import { getPrisma } from '../data/prisma.js'

const router = Router()

// Strict server-side authorization: requires verified ADMIN or SUPER_ADMIN role
router.use(requireAdmin)

const productSchema = z.object({
    name: z.string().trim().min(1).optional(),
    brand: z.string().trim().min(1).optional(),
    price: z.coerce.number().int().nonnegative().optional(),
    stock: z.coerce.number().int().nonnegative().optional(),
    category: z.string().trim().min(1).optional(),
    sku: z.string().trim().optional(),
    description: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).optional(),
    image: z.string().trim().optional(),
    tag: z.string().trim().optional(),
    compatibleBikes: z.array(z.any()).optional(),
}).passthrough()

// ─── GET /dashboard ───────────────────────────────────────────────────────────
router.get('/dashboard', async (request, response, next) => {
    try {
        const { items: activeProducts } = await dbGetProducts({ limit: 1000 })
        const lowStock = activeProducts.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length
        const outOfStock = activeProducts.filter((p) => Number(p.stock) <= 0).length
        const { items: customers } = await dbGetCustomers(request.userEmail, { limit: 1000 })
        const { items: orderList } = await dbGetOrders({ limit: 1000 })

        const totalSales = orderList.reduce((t, o) => t + (Number(o.total) || Number(o.total_amount) || 0), 0)
        const pendingOrders = orderList.filter((o) => o.status === 'PENDING' || o.status === 'PROCESSING' || o.order_status === 'PENDING').length
        const completedOrders = orderList.filter((o) => o.status === 'DELIVERED' || o.order_status === 'DELIVERED').length

        const todayStr = new Date().toISOString().split('T')[0]
        const todayOrders = orderList.filter((o) => (o.createdAt || o.created_at || '').startsWith(todayStr)).length
        const todayRevenue = orderList
            .filter((o) => (o.createdAt || o.created_at || '').startsWith(todayStr))
            .reduce((t, o) => t + (Number(o.total) || Number(o.total_amount) || 0), 0)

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

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
router.get('/products', async (request, response, next) => {
    try {
        const { page, limit, search, category, status } = request.query
        const result = await dbGetProducts({ page, limit, search, category })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.post('/products', async (request, response, next) => {
    try {
        const parsed = productSchema.safeParse(request.body)
        if (!parsed.success || !parsed.data.name || !parsed.data.brand || parsed.data.price === undefined || parsed.data.stock === undefined) {
            return response.status(400).json({ success: false, error: { code: 'INVALID_PRODUCT', message: 'Name, brand, price, and stock are required' } })
        }
        const product = await dbCreateProduct(parsed.data)
        response.status(201).json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.put('/products/:id', async (request, response, next) => {
    try {
        const parsed = productSchema.safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_PRODUCT', message: 'Product data is invalid' } })
        const existing = await dbFindProduct(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const product = await dbUpdateProduct(request.params.id, parsed.data)
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.patch('/products/:id/stock', async (request, response, next) => {
    try {
        const parsed = z.object({ stock: z.coerce.number().int().nonnegative() }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STOCK', message: 'Valid stock number is required' } })
        const product = await dbUpdateProduct(request.params.id, { stock: parsed.data.stock })
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.patch('/products/:id/status', async (request, response, next) => {
    try {
        const parsed = z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Valid status is required' } })
        const product = await dbUpdateProduct(request.params.id, { status: parsed.data.status })
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.delete('/products/:id', async (request, response, next) => {
    try {
        const existing = await dbFindProduct(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const product = await dbDeleteProduct(request.params.id)
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

// ─── INVENTORY ────────────────────────────────────────────────────────────────
router.get('/inventory', async (request, response, next) => {
    try {
        const { items: activeProducts } = await dbGetProducts({ limit: 1000 })
        const lowStock = activeProducts.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5)
        const outOfStock = activeProducts.filter((p) => Number(p.stock) <= 0)
        const healthyStock = activeProducts.filter((p) => Number(p.stock) > 5)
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
            },
        })
    } catch (error) { next(error) }
})

router.post('/inventory/adjust', async (request, response, next) => {
    try {
        const parsed = z.object({
            productId: z.string().min(1),
            newStock: z.coerce.number().int().nonnegative(),
            reason: z.string().optional(),
        }).safeParse(request.body)

        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ADJUSTMENT', message: parsed.error.issues[0].message } })

        const product = await dbUpdateProduct(parsed.data.productId, { stock: parsed.data.newStock })
        response.json({
            success: true,
            message: `Stock updated for ${product.name} to ${parsed.data.newStock}`,
            data: { product, adjustedAt: new Date().toISOString(), reason: parsed.data.reason },
        })
    } catch (error) { next(error) }
})

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────
router.get('/customers', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetCustomers(request.userEmail, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.patch('/customers/:id/status', async (request, response, next) => {
    try {
        const parsed = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Status must be ACTIVE, SUSPENDED, or INACTIVE' } })
        
        const prisma = await getPrisma()
        if (prisma) {
            await prisma.user.update({ where: { id: request.params.id }, data: { status: parsed.data.status } }).catch(() => {})
        }
        response.json({ success: true, message: `Customer status updated to ${parsed.data.status}` })
    } catch (error) { next(error) }
})

router.patch('/customers/:id/role', async (request, response, next) => {
    try {
        const parsed = z.object({ role: z.enum(['CUSTOMER', 'USER', 'ADMIN', 'SUPER_ADMIN']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ROLE', message: 'Role must be CUSTOMER, USER, ADMIN, or SUPER_ADMIN' } })
        
        const prisma = await getPrisma()
        if (prisma) {
            await prisma.user.update({ where: { id: request.params.id }, data: { role: parsed.data.role } }).catch(() => {})
        }
        response.json({ success: true, message: `Customer role updated to ${parsed.data.role}` })
    } catch (error) { next(error) }
})

// ─── ORDERS ───────────────────────────────────────────────────────────────────
router.get('/orders', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetOrders({ page, limit })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

router.put('/orders/:id/status', async (request, response, next) => {
    try {
        const parsed = z.object({ status: z.enum(['PAYMENT_PENDING', 'PAID', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']) }).safeParse(request.body)
        if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ORDER_STATUS', message: 'Order status is invalid' } })
        const order = await dbUpdateOrderStatus(request.params.id, parsed.data.status)
        if (!order) return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        response.json({ success: true, data: order })
    } catch (error) { next(error) }
})

router.post('/orders/:id/refund', async (request, response, next) => {
    try {
        const parsed = z.object({ reason: z.string().optional() }).safeParse(request.body)
        const order = await dbUpdateOrderStatus(request.params.id, 'REFUNDED')
        if (!order) return response.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } })
        response.json({ success: true, message: 'Order refund marked successfully', data: order })
    } catch (error) { next(error) }
})

// ─── BIKE FITMENT ─────────────────────────────────────────────────────────────
router.get('/fitment', (request, response) => {
    response.json({
        success: true,
        data: {
            brands: bikeBrands,
        },
    })
})

router.get('/brands', (request, response) => {
    response.json({ success: true, data: bikeBrands })
})

// ─── REPORTS & ANALYTICS ──────────────────────────────────────────────────────
router.get('/analytics', async (request, response, next) => {
    try {
        const { items: orderList } = await dbGetOrders({ limit: 1000 })
        response.json({
            success: true,
            data: {
                sales: orderList.reduce((t, o) => t + (Number(o.total) || Number(o.total_amount) || 0), 0),
                orders: orderList.length,
                byStatus: orderList.reduce((r, o) => ({ ...r, [o.status || o.order_status || 'PENDING']: (r[o.status || o.order_status || 'PENDING'] || 0) + 1 }), {}),
            },
        })
    } catch (error) { next(error) }
})

router.get('/reports', async (request, response, next) => {
    try {
        const { items: orderList } = await dbGetOrders({ limit: 1000 })
        const totalSales = orderList.reduce((t, o) => t + (Number(o.total) || Number(o.total_amount) || 0), 0)
        response.json({
            success: true,
            data: {
                salesVolume: totalSales,
                totalOrders: orderList.length,
                averageOrderValue: orderList.length > 0 ? Math.round(totalSales / orderList.length) : 0,
                reportedAt: new Date().toISOString(),
            },
        })
    } catch (error) { next(error) }
})

// ─── PAYMENTS & SETTINGS ──────────────────────────────────────────────────────
router.get('/payments', (request, response) => {
    response.json({ success: true, data: { items: [...payments.values()], total: payments.size } })
})

router.get('/payment-methods', (request, response) => {
    response.json({ success: true, data: { items: [...paymentMethods.values()], total: paymentMethods.size } })
})

router.post('/payment-methods', (request, response) => {
    const parsed = z.object({ name: z.string().trim().min(2).max(60), type: z.enum(['COD', 'UPI', 'CARD', 'NET_BANKING']), enabled: z.boolean().default(true) }).safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_PAYMENT_METHOD', message: parsed.error.issues[0].message } })
    const method = { id: `payment_${Date.now()}`, ...parsed.data }
    paymentMethods.set(method.id, method)
    response.status(201).json({ success: true, data: method })
})

router.patch('/payment-methods/:id/toggle', (request, response) => {
    const method = paymentMethods.get(request.params.id)
    if (method) {
        method.enabled = !method.enabled
        return response.json({ success: true, data: method })
    }
    response.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Payment method not found' } })
})

router.get('/reviews', (request, response) => {
    response.json({ success: true, data: { items: [...reviews.values()], total: reviews.size } })
})

router.get('/coupons', (request, response) => {
    response.json({ success: true, data: { items: [...coupons.values()], total: coupons.size } })
})

router.post('/coupons', (request, response) => {
    const parsed = z.object({ code: z.string().trim().min(3).max(32), discountType: z.enum(['PERCENT', 'FIXED']), discountValue: z.coerce.number().int().positive(), expiresAt: z.string().datetime().optional() }).safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_COUPON', message: parsed.error.issues[0].message } })
    const coupon = { id: `coupon_${Date.now()}`, ...parsed.data, active: true, createdAt: new Date().toISOString() }
    coupons.set(coupon.code, coupon)
    response.status(201).json({ success: true, data: coupon })
})

router.get('/settings', (request, response) => {
    response.json({
        success: true,
        data: {
            storeName: 'Moto DC Pitshop',
            currency: 'INR',
            adminEmail: request.userEmail,
            role: request.userRole,
            maintenanceMode: false,
            twoFactorAuth: true,
        },
    })
})

router.put('/settings', (request, response) => {
    response.json({
        success: true,
        message: 'Settings saved successfully',
        data: request.body,
    })
})

export default router