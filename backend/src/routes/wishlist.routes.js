import { Router } from 'express'
import { getPrisma } from '../data/prisma.js'
import { wishlist } from '../data/store.js'
import { findProduct } from '../services/cart.service.js'

const router = Router()

function getUserId(request) { return request.auth.userId }

function memoryItems(userId) {
    if (!wishlist.has(userId)) wishlist.set(userId, new Set())
    return wishlist.get(userId)
}

async function getPersistentWishlist(userId) {
    try {
        const prisma = await getPrisma()
        if (!prisma?.wishlist) return null
        return await prisma.wishlist.upsert({
            where: { userId },
            create: { userId },
            update: {},
            include: { items: { include: { product: true } } },
        })
    } catch {
        return null
    }
}

router.get('/', async (request, response, next) => {
    try {
        const persistent = await getPersistentWishlist(getUserId(request))
        if (persistent) return response.json({ success: true, data: persistent.items.map((item) => item.product) })
        response.json({ success: true, data: [...memoryItems(getUserId(request))] })
    } catch (error) {
        next(error)
    }
})

router.post('/:productId', async (request, response, next) => {
    try {
        if (!findProduct(request.params.productId)) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const userId = getUserId(request)
        const persistent = await getPersistentWishlist(userId)
        if (persistent) {
            const item = await persistent.items.find((entry) => entry.productId === request.params.productId)
            const prisma = await getPrisma()
            if (item) await prisma.wishlistItem.delete({ where: { id: item.id } })
            else await prisma.wishlistItem.create({ data: { wishlistId: persistent.id, productId: request.params.productId } })
            const updated = await prisma.wishlist.findUnique({ where: { id: persistent.id }, include: { items: { include: { product: true } } } })
            return response.status(item ? 200 : 201).json({ success: true, data: updated.items.map((entry) => entry.product) })
        }
        const items = memoryItems(userId)
        if (items.has(request.params.productId)) items.delete(request.params.productId)
        else items.add(request.params.productId)
        response.status(200).json({ success: true, data: [...items] })
    } catch (error) {
        next(error)
    }
})

router.delete('/:productId', async (request, response, next) => {
    try {
        if (!findProduct(request.params.productId)) return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        const userId = getUserId(request)
        const persistent = await getPersistentWishlist(userId)
        if (persistent) {
            const prisma = await getPrisma()
            await prisma.wishlistItem.deleteMany({ where: { wishlistId: persistent.id, productId: request.params.productId } })
            const updated = await prisma.wishlist.findUnique({ where: { id: persistent.id }, include: { items: { include: { product: true } } } })
            return response.json({ success: true, data: updated.items.map((entry) => entry.product) })
        }
        memoryItems(userId).delete(request.params.productId)
        response.json({ success: true, data: [...memoryItems(userId)] })
    } catch (error) {
        next(error)
    }
})

export default router
