import { Router } from 'express'
import { z } from 'zod'
import { carts } from '../data/store.js'
import { calculateCart, findProduct, getCart } from '../services/cart.service.js'

const router = Router()
const itemSchema = z.object({ productId: z.string(), quantity: z.number().int().min(1).max(20) })

function getUserId(request) { return request.auth.userId }

router.get('/', (request, response) => response.json({ success: true, data: calculateCart(getUserId(request)) }))

router.post('/items', (request, response) => {
    const parsed = itemSchema.safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: parsed.error.issues[0].message } })
    const product = findProduct(parsed.data.productId)
    if (!product) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
    if (parsed.data.quantity > product.stock) return response.status(409).json({ success: false, error: { code: 'INSUFFICIENT_STOCK', message: 'Requested quantity is unavailable' } })
    getCart(getUserId(request)).set(product.id, parsed.data.quantity)
    response.status(201).json({ success: true, data: calculateCart(getUserId(request)) })
})

router.patch('/items/:productId', (request, response) => {
    const parsed = z.object({ quantity: z.number().int().min(1).max(20) }).safeParse(request.body)
    const product = findProduct(request.params.productId)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Quantity must be a positive integer' } })
    if (!product) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
    if (parsed.data.quantity > product.stock) return response.status(409).json({ success: false, error: { code: 'INSUFFICIENT_STOCK', message: 'Requested quantity is unavailable' } })
    getCart(getUserId(request)).set(product.id, parsed.data.quantity)
    response.json({ success: true, data: calculateCart(getUserId(request)) })
})

router.delete('/items/:productId', (request, response) => {
    getCart(getUserId(request)).delete(request.params.productId)
    response.json({ success: true, data: calculateCart(getUserId(request)) })
})

router.delete('/', (request, response) => {
    carts.delete(getUserId(request))
    response.json({ success: true, data: calculateCart(getUserId(request)) })
})

export default router
