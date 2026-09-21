import { Router } from 'express'
import { z } from 'zod'
import { coupons, paymentMethods, payments, reviews } from '../data/store.js'
import { bikeBrands } from '../data/store.js'
import { requireAdmin } from '../middleware/auth.js'
import {
    dbGetProducts, dbFindProduct, dbCreateProduct, dbUpdateProduct, dbDeleteProduct,
    dbGetOrders, dbUpdateOrderStatus, dbGetCustomers, dbCreatePayment,
} from '../services/db.service.js'

const router = Router()
router.use(requireAdmin)

const productSchema = z.object({
    name: z.string().trim().min(1).optional(),
    brand: z.string().trim().min(1).optional(),
    price: z.coerce.number().int().nonnegative().optional(),
    stock: z.coerce.number().int().nonnegative().optional(),
    category: z.string().trim().min(1).optional(),
    image: z.string().trim().optional(),
    tag: z.string().trim().optional(),
}).strict()

router.get('/dashboard', async (request, response, next) => {
    try {
        const { items: activeProducts } = await dbGetProducts({ limit: 1000 })
        const lowStock = activeProducts.filter((p) => p.stock <= 5).length
        const { items: customers } = await dbGetCustomers(request.userEmail, { limit: 1000 })
        response.json({
            success: true,
            data: {
                metrics: {
                    products: activeProducts.length,
                    stock: activeProducts.reduce((t, p) => t + p.stock, 0),
                    inventoryValue: activeProducts.reduce((t, p) => t + p.price * p.stock, 0),
                    lowStock,
                    customers: customers.length,
                },
                recentOrders: [],
            },
        })
    } catch (error) { next(error) }
})

router.get('/products', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetProducts({ page, limit })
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

router.delete('/products/:id', async (request, response, next) => {
    try {
        const existing = await dbFindProduct(request.params.id)
        if (!existing) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const product = await dbDeleteProduct(request.params.id)
        response.json({ success: true, data: product })
    } catch (error) { next(error) }
})

router.get('/customers', async (request, response, next) => {
    try {
        const { page, limit } = request.query
        const result = await dbGetCustomers(request.userEmail, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) { next(error) }
})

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

router.get('/analytics', async (request, response, next) => {
    try {
        const { items: orderList } = await dbGetOrders({ limit: 1000 })
        response.json({
            success: true,
            data: {
                sales: orderList.reduce((t, o) => t + o.total, 0),
                orders: orderList.length,
                byStatus: orderList.reduce((r, o) => ({ ...r, [o.status]: (r[o.status] || 0) + 1 }), {}),
            },
        })
    } catch (error) { next(error) }
})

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
    response.json({ success: true, data: { storeName: 'Moto DC', currency: 'INR', adminEmail: request.userEmail } })
})

router.get('/brands', (request, response) => {
    response.json({ success: true, data: bikeBrands })
})

export default router