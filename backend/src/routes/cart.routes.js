import { Router } from 'express'
import { z } from 'zod'
import {
    clearUserCart,
    getUserCartSummary,
    removeUserCartItem,
    setUserCartItem,
} from '../services/cart.service.js'

const router = Router()
const itemSchema = z.object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1).max(20),
    variantId: z.string().min(1).optional().nullable(),
})

function getUserId(request) {
    return request.auth.userId
}

router.get('/', async (request, response, next) => {
    try {
        const cart = await getUserCartSummary(getUserId(request))
        response.json({ success: true, data: cart })
    } catch (error) {
        next(error)
    }
})

router.post('/items', async (request, response, next) => {
    const parsed = itemSchema.safeParse(request.body)
    if (!parsed.success) {
        return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: parsed.error.issues[0].message } })
    }
    try {
        const cart = await setUserCartItem(
            getUserId(request),
            parsed.data.productId,
            parsed.data.quantity,
            parsed.data.variantId ?? null
        )
        response.status(201).json({ success: true, data: cart })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
        }
        next(error)
    }
})

router.patch('/items/:productId', async (request, response, next) => {
    const parsed = z.object({
        quantity: z.number().int().min(1).max(20),
        variantId: z.string().min(1).optional().nullable(),
    }).safeParse(request.body)
    if (!parsed.success) {
        return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Quantity must be a positive integer' } })
    }
    try {
        const cart = await setUserCartItem(
            getUserId(request),
            request.params.productId,
            parsed.data.quantity,
            parsed.data.variantId ?? null
        )
        response.json({ success: true, data: cart })
    } catch (error) {
        if (error.statusCode) {
            return response.status(error.statusCode).json({ success: false, error: { code: error.code, message: error.message } })
        }
        next(error)
    }
})

router.delete('/items/:productId', async (request, response, next) => {
    try {
        const variantId = typeof request.query?.variantId === 'string' && request.query.variantId !== ''
            ? request.query.variantId
            : null
        const cart = await removeUserCartItem(getUserId(request), request.params.productId, variantId)
        response.json({ success: true, data: cart })
    } catch (error) {
        next(error)
    }
})

router.delete('/', async (request, response, next) => {
    try {
        const cart = await clearUserCart(getUserId(request))
        response.json({ success: true, data: cart })
    } catch (error) {
        next(error)
    }
})

export default router
