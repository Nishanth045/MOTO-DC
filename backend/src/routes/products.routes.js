/**
 * products.routes.js
 *
 * GET /products              — paginated product list with category/bike/price/search/sort filters
 * GET /products/:id          — single product detail (by ID or slug)
 * GET /products/:id/reviews  — paginated approved reviews for a product
 * GET /products/:id/fitment  — compatible bikes list + compatibility check for a product
 */

import { Router } from 'express'
import { dbGetProducts, dbFindProduct, dbGetProductReviews, dbGetFitments } from '../services/db.service.js'
import { checkCompatibility } from '../services/fitmentService.js'
import { z } from 'zod'

const router = Router()

const listQuerySchema = z.object({
    category: z.string().optional(),
    company: z.string().optional(),
    model: z.string().optional(),
    year: z.string().max(20).optional(),
    variant: z.string().max(60).optional(),
    productBrand: z.string().max(100).optional(),
    helmetSize: z.string().max(40).optional(),
    helmetType: z.string().max(60).optional(),
    tyreSize: z.string().max(40).optional(),
    tyrePosition: z.string().max(40).optional(),
    tubeType: z.string().max(40).optional(),
    lightType: z.string().max(60).optional(),
    partType: z.string().max(60).optional(),
    fitmentMode: z.enum(['all', 'compatible', 'universal']).optional(),
    search: z.string().max(100).optional(),
    sort: z.enum(['relevance', 'newest', 'price-asc', 'price-desc', 'name-asc']).optional(),
    inStock: z.enum(['true', 'false']).optional(),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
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
        const {
            category,
            company,
            model,
            year,
            variant,
            productBrand,
            helmetSize,
            helmetType,
            tyreSize,
            tyrePosition,
            tubeType,
            lightType,
            partType,
            fitmentMode,
            search,
            sort,
            inStock,
            minPrice,
            maxPrice,
            page,
            limit,
        } = parsed.data
        const result = await dbGetProducts({
            category,
            company,
            model,
            year,
            variant,
            productBrand,
            helmetSize,
            helmetType,
            tyreSize,
            tyrePosition,
            tubeType,
            lightType,
            partType,
            fitmentMode,
            search,
            sort,
            inStock,
            minPrice,
            maxPrice,
            page,
            limit,
        })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

// GET /products/:id
router.get('/:id', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.id)
        if (!product || (product.status && product.status !== 'ACTIVE')) {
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

// GET /products/:id/fitment
router.get('/:id/fitment', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.id)
        if (!product || (product.status && product.status !== 'ACTIVE')) {
            return response.status(404).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
            })
        }
        const { brand, model, year, variant } = request.query
        if (brand || model) {
            const check = await checkCompatibility({ productId: product.id, brand, model, year, variant })
            return response.json({ success: true, data: check })
        }
        const fitments = await dbGetFitments({ productId: product.id })
        response.json({
            success: true,
            data: {
                productId: product.id,
                fitmentType: product.fitmentType || 'VEHICLE_SPECIFIC',
                fitments,
            },
        })
    } catch (error) {
        next(error)
    }
})

// GET /products/:id/reviews
router.get('/:id/reviews', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.id)
        if (!product || (product.status && product.status !== 'ACTIVE')) {
            return response.status(404).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
            })
        }
        const parsed = listQuerySchema.safeParse(request.query)
        const { page, limit } = parsed.success ? parsed.data : { page: 1, limit: 20 }
        const result = await dbGetProductReviews(product.id, { page, limit })
        response.json({ success: true, data: result })
    } catch (error) {
        next(error)
    }
})

export default router
