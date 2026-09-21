import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import {
    dbFindProduct,
    dbGetProductReviews,
    dbGetUserReviews,
    dbFindReview,
    dbFindUserProductReview,
    dbHasPurchasedProduct,
    dbCreateReview,
    dbUpdateReview,
    dbDeleteReview,
} from '../services/db.service.js'

const router = Router()

const createReviewSchema = z.object({
    productId: z.string().trim().min(1, 'Product ID is required'),
    rating: z.number().int('Rating must be an integer').min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5'),
    body: z.string().trim().max(1000, 'Review text cannot exceed 1000 characters').optional(),
}).strict()

const updateReviewSchema = z.object({
    rating: z.number().int('Rating must be an integer').min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5').optional(),
    body: z.string().trim().max(1000, 'Review text cannot exceed 1000 characters').optional(),
}).strict().refine((data) => data.rating !== undefined || data.body !== undefined, {
    message: 'At least one field (rating or body) must be provided for update',
})

// GET /api/v1/reviews/mine — customer's own reviews
router.get('/mine', async (request, response, next) => {
    try {
        const userReviews = await dbGetUserReviews(request.auth.userId)
        response.json({ success: true, data: userReviews })
    } catch (error) {
        next(error)
    }
})

// GET /api/v1/reviews/product/:productId — reviews for a specific product
router.get('/product/:productId', async (request, response, next) => {
    try {
        const productReviews = await dbGetProductReviews(request.params.productId)
        response.json({ success: true, data: productReviews })
    } catch (error) {
        next(error)
    }
})

// POST /api/v1/reviews — submit a new review (verified purchase & unique check)
router.post('/', async (request, response, next) => {
    try {
        const parsed = createReviewSchema.safeParse(request.body)
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_REVIEW', message: parsed.error.issues[0].message },
            })
        }

        const { productId, rating, body } = parsed.data
        const userId = request.auth.userId

        // 1. Verify product exists
        const product = await dbFindProduct(productId)
        if (!product) {
            return response.status(404).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
            })
        }

        // 2. Verify purchase: Authenticated User -> Order -> OrderItem -> Product
        const hasPurchased = await dbHasPurchasedProduct(userId, productId)
        if (!hasPurchased) {
            return response.status(403).json({
                success: false,
                error: {
                    code: 'PURCHASE_REQUIRED',
                    message: 'Only customers who purchased this product can review it',
                },
            })
        }

        // 3. Prevent duplicate reviews: UNIQUE(userId, productId)
        const existingReview = await dbFindUserProductReview(userId, productId)
        if (existingReview) {
            return response.status(409).json({
                success: false,
                error: {
                    code: 'DUPLICATE_REVIEW',
                    message: 'You have already reviewed this product',
                },
            })
        }

        const now = new Date().toISOString()
        const review = {
            id: `review_${crypto.randomUUID()}`,
            userId,
            productId,
            rating,
            body: body || null,
            approved: false,
            createdAt: now,
            updatedAt: now,
        }

        const created = await dbCreateReview(review)
        response.status(201).json({ success: true, data: created })
    } catch (error) {
        next(error)
    }
})

// GET /api/v1/reviews/:id — retrieve a review
router.get('/:id', async (request, response, next) => {
    try {
        const review = await dbFindReview(request.params.id)
        if (!review) {
            return response.status(404).json({
                success: false,
                error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
            })
        }

        // If private request by non-owner, isolate data
        if (review.userId !== request.auth.userId && request.auth.role !== 'ADMIN') {
            return response.status(404).json({
                success: false,
                error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
            })
        }

        response.json({ success: true, data: review })
    } catch (error) {
        next(error)
    }
})

// PUT or PATCH /api/v1/reviews/:id — edit own review
const handleUpdateReview = async (request, response, next) => {
    try {
        const parsed = updateReviewSchema.safeParse(request.body)
        if (!parsed.success) {
            return response.status(400).json({
                success: false,
                error: { code: 'INVALID_REVIEW', message: parsed.error.issues[0].message },
            })
        }

        const review = await dbFindReview(request.params.id)
        if (!review) {
            return response.status(404).json({
                success: false,
                error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
            })
        }

        // Verify ownership — prevent unauthorized edits
        if (review.userId !== request.auth.userId) {
            return response.status(403).json({
                success: false,
                error: { code: 'FORBIDDEN', message: 'You are not authorized to edit this review' },
            })
        }

        const updated = await dbUpdateReview(review.id, parsed.data)
        response.json({ success: true, data: updated, message: 'Review updated successfully' })
    } catch (error) {
        next(error)
    }
}

router.put('/:id', handleUpdateReview)
router.patch('/:id', handleUpdateReview)

// DELETE /api/v1/reviews/:id — delete own review
router.delete('/:id', async (request, response, next) => {
    try {
        const review = await dbFindReview(request.params.id)
        if (!review) {
            return response.status(404).json({
                success: false,
                error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
            })
        }

        // Verify ownership — prevent unauthorized deletion
        if (review.userId !== request.auth.userId && request.auth.role !== 'ADMIN') {
            return response.status(403).json({
                success: false,
                error: { code: 'FORBIDDEN', message: 'You are not authorized to delete this review' },
            })
        }

        const deleted = await dbDeleteReview(review.id)
        response.json({ success: true, data: deleted, message: 'Review deleted successfully' })
    } catch (error) {
        next(error)
    }
})

export default router