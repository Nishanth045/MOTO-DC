/**
 * products.routes.js
 *
 * GET /products        — paginated product list with optional category/search filters
 * GET /products/:id    — single product detail
 * GET /products/:id/reviews — paginated approved reviews for a product
 */

import { Router } from 'express'
import { dbGetProducts, dbFindProduct, dbGetProductReviews } from '../services/db.service.js'
import { z } from 'zod'

const router = Router()

const listQuerySchema = z.object({
    category: z.string().optional(),
    company: z.string().optional(),
    model: z.string().optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
})

// GET /products
router.get('/', async (request, response, next) => {
    try {
        const parsed = listQuerySchema.safeParse(request.query)
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_QUERY', message: parsed.error.issues[0].message },
            })
        }
        const { category, company, model, search, page, limit } = parsed.data
        const result = await dbGetProducts({ category, company, model, search, page, limit })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

// GET /products/:id
router.get('/:id', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.id)
        if (!product) {
            return response.status(404).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
            })
        }
        response.json({ success: true, data: product })
    } catch (error) {
        next(error)
    }
})

// GET /products/:id/reviews
router.get('/:id/reviews', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.id)
        if (!product) {
            return response.status(404).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
            })
        }
        const parsed = listQuerySchema.safeParse(request.query)
        const { page, limit } = parsed.success ? parsed.data : { page: 1, limit: 20 }
        const result = await dbGetProductReviews(request.params.id, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

export default router
