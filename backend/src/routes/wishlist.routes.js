import { Router } from 'express'
import { getPrisma } from '../data/prisma.js'
import { wishlist } from '../data/store.js'
import { dbFindProduct } from '../services/db.service.js'

const router = Router()

function getUserId(request) {
    return request.auth.userId
}

function memoryItems(userId) {
    if (!wishlist.has(userId)) wishlist.set(userId, new Set())
    return wishlist.get(userId)
}

async function getPersistentWishlist(userId) {
    const prisma = await getPrisma()
    if (!prisma) return null
    return prisma.wishlist.upsert({
        where: { userId },
        create: { userId },
        update: {},
        include: {
            items: {
                include: { product: { include: { category: true, images: true } } },
                orderBy: { createdAt: 'desc' },
            },
        },
    })
}

function mapWishlistProducts(entries) {
    return entries
        .filter((entry) => entry.product && !entry.product.isDeleted)
        .map((entry) => ({
            id: entry.product.id,
            slug: entry.product.slug,
            name: entry.product.name,
            brand: entry.product.brand,
            price: entry.product.price,
            stock: entry.product.stock,
            category: entry.product.category?.slug || null,
            image: entry.product.image || entry.product.images?.[0]?.url || '',
        }))
}

router.get('/', async (request, response, next) => {
    try {
        const persistent = await getPersistentWishlist(getUserId(request))
        if (persistent) {
            return response.json({ success: true, data: mapWishlistProducts(persistent.items) })
        }
        response.json({ success: true, data: [...memoryItems(getUserId(request))] })
    } catch (error) {
        next(error)
    }
})

router.post('/:productId', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.productId)
        if (!product) {
            return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        }
        const userId = getUserId(request)
        const persistent = await getPersistentWishlist(userId)
        if (persistent) {
            const prisma = await getPrisma()
            const existing = persistent.items.find((entry) => entry.productId === product.id)
            if (existing) {
                await prisma.wishlistItem.delete({ where: { id: existing.id } })
            } else {
                await prisma.wishlistItem.create({ data: { wishlistId: persistent.id, productId: product.id } })
            }
            const updated = await getPersistentWishlist(userId)
            return response.status(existing ? 200 : 201).json({ success: true, data: mapWishlistProducts(updated.items) })
        }

        const items = memoryItems(userId)
        const existed = items.has(product.id)
        if (existed) items.delete(product.id)
        else items.add(product.id)
        response.status(existed ? 200 : 201).json({ success: true, data: [...items] })
    } catch (error) {
        next(error)
    }
})

router.delete('/:productId', async (request, response, next) => {
    try {
        const product = await dbFindProduct(request.params.productId)
        if (!product) {
            return response.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } })
        }
        const userId = getUserId(request)
        const persistent = await getPersistentWishlist(userId)
        if (persistent) {
            const prisma = await getPrisma()
            await prisma.wishlistItem.deleteMany({ where: { wishlistId: persistent.id, productId: product.id } })
            const updated = await getPersistentWishlist(userId)
            return response.json({ success: true, data: mapWishlistProducts(updated.items) })
        }
        memoryItems(userId).delete(product.id)
        response.json({ success: true, data: [...memoryItems(userId)] })
    } catch (error) {
        next(error)
    }
})

export default router
