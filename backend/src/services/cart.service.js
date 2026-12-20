import { getPrisma } from '../data/prisma.js'
import { carts as memCarts, products as memProducts } from '../data/store.js'
import { dbFindProduct, dbGetStoreSettings } from './db.service.js'

function getMemCartMap(userId) {
    if (!memCarts.has(userId)) memCarts.set(userId, new Map())
    return memCarts.get(userId)
}

async function computeTotals(items) {
    const settings = await dbGetStoreSettings('general').catch(() => ({}))
    const threshold = Number(settings?.freeShippingThreshold ?? 3000)
    const fee = Number(settings?.shippingFee ?? 150)
    const taxRate = Number(settings?.taxRatePercent ?? 18) / 100

    const subtotal = items.reduce((sum, item) => sum + Number(item.product.price) * Number(item.quantity), 0)
    const tax = Math.round(subtotal * taxRate)
    const shipping = subtotal >= threshold || subtotal === 0 ? 0 : fee
    return {
        items,
        subtotal,
        tax,
        shipping,
        total: subtotal + tax + shipping,
        currency: 'INR',
    }
}

export async function findProduct(productId) {
    return dbFindProduct(productId)
}

export function findProductById(productId) {
    return memProducts.find((item) => item.id === productId)
}

export function resolveProductVariant(product, variantId = null) {
    const allVariants = Array.isArray(product?.variants) ? product.variants : []
    const activeVariants = allVariants.filter((v) => (v.status || 'ACTIVE') === 'ACTIVE')

    if (allVariants.length === 0) {
        if (variantId) {
            const err = new Error(`Selected option not found for ${product?.name || 'product'}`)
            err.statusCode = 404
            err.code = 'VARIANT_NOT_FOUND'
            throw err
        }
        return null
    }

    if (variantId) {
        const match = allVariants.find((v) => v.id === variantId)
        if (!match) {
            const err = new Error(`Selected option not found for ${product?.name || 'product'}`)
            err.statusCode = 404
            err.code = 'VARIANT_NOT_FOUND'
            throw err
        }
        if ((match.status || 'ACTIVE') !== 'ACTIVE') {
            const err = new Error(`${product.name} (${match.label}) is currently unavailable`)
            err.statusCode = 409
            err.code = 'VARIANT_UNAVAILABLE'
            throw err
        }
        return match
    }

    if (activeVariants.length === 1) {
        return activeVariants[0]
    }
    if (activeVariants.length > 1) {
        const optionLabel = activeVariants[0]?.optionName || 'Option'
        const err = new Error(`Please select a ${optionLabel.toLowerCase()} for ${product.name}`)
        err.statusCode = 400
        err.code = 'VARIANT_REQUIRED'
        throw err
    }

    const err = new Error(`No purchasable options are currently available for ${product.name}`)
    err.statusCode = 409
    err.code = 'VARIANT_UNAVAILABLE'
    throw err
}

function buildCartItemProductView(product, variant = null) {
    return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        sku: variant?.sku || product.sku || null,
        price: variant ? Number(variant.price) : Number(product.price),
        currency: product.currency || 'INR',
        stock: variant ? Number(variant.stock || 0) : Number(product.stock || 0),
        category: product.category?.slug || product.category || null,
        image: product.image || product.images?.[0]?.url || '',
        variantId: variant?.id || null,
        variantLabel: variant?.label || null,
        variantOptionName: variant?.optionName || null,
    }
}

export async function getUserCartSummary(userId) {
    const prisma = await getPrisma()
    if (prisma) {
        const cart = await prisma.cart.findUnique({
            where: { userId },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                category: true,
                                images: { orderBy: { sortOrder: 'asc' } },
                                variants: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] },
                            },
                        },
                        variant: true,
                    },
                    orderBy: { id: 'asc' },
                },
            },
        })

        const validItems = (cart?.items || [])
            .filter((entry) => {
                if (!entry.product || entry.product.isDeleted || entry.product.status !== 'ACTIVE') return false
                if (entry.variantId && (!entry.variant || entry.variant.status !== 'ACTIVE')) return false
                return true
            })
            .map((entry) => ({
                id: entry.id,
                productId: entry.productId,
                variantId: entry.variant?.id || null,
                variantLabel: entry.variant?.label || null,
                quantity: entry.quantity,
                product: buildCartItemProductView(entry.product, entry.variant || null),
            }))

        return computeTotals(validItems)
    }

    const memMap = getMemCartMap(userId)
    const items = []
    for (const [key, rawVal] of memMap.entries()) {
        const isObj = rawVal && typeof rawVal === 'object'
        const productId = isObj ? rawVal.productId : key
        const variantId = isObj ? rawVal.variantId : null
        const quantity = isObj ? rawVal.quantity : Number(rawVal)
        const product = await dbFindProduct(productId)
        if (!product || product.isDeleted || (product.status && product.status !== 'ACTIVE')) continue
        let variant = null
        if (variantId) {
            variant = (product.variants || []).find((v) => v.id === variantId && (v.status || 'ACTIVE') === 'ACTIVE') || null
            if (!variant) continue
        }
        items.push({
            id: key,
            productId,
            variantId: variant?.id || null,
            variantLabel: variant?.label || null,
            quantity,
            product: buildCartItemProductView(product, variant),
        })
    }
    return computeTotals(items)
}

export async function setUserCartItem(userId, productId, quantity, variantId = null) {
    const product = await dbFindProduct(productId)
    if (!product || product.isDeleted || (product.status && product.status !== 'ACTIVE')) {
        const err = new Error('Product not found or currently unavailable')
        err.statusCode = 404
        err.code = 'PRODUCT_NOT_FOUND'
        throw err
    }

    const targetVariant = resolveProductVariant(product, variantId)
    const displayLabel = targetVariant ? `${product.name} (${targetVariant.label})` : product.name
    const availableStock = targetVariant ? Number(targetVariant.stock || 0) : Number(product.stock || 0)
    if (availableStock <= 0) {
        const err = new Error(`${displayLabel} is currently out of stock`)
        err.statusCode = 409
        err.code = 'INSUFFICIENT_STOCK'
        throw err
    }
    if (quantity > availableStock) {
        const err = new Error(
            `Only ${availableStock} unit${availableStock === 1 ? '' : 's'} of ${displayLabel} available in stock`
        )
        err.statusCode = 409
        err.code = 'INSUFFICIENT_STOCK'
        throw err
    }

    const prisma = await getPrisma()
    if (prisma) {
        const cart = await prisma.cart.upsert({
            where: { userId },
            create: { userId },
            update: {},
        })
        const variantKey = targetVariant ? targetVariant.id : ''
        await prisma.cartItem.upsert({
            where: {
                cartId_productId_variantKey: {
                    cartId: cart.id,
                    productId: product.id,
                    variantKey,
                },
            },
            create: {
                cartId: cart.id,
                productId: product.id,
                variantId: targetVariant?.id || null,
                variantKey,
                quantity,
            },
            update: {
                quantity,
                variantId: targetVariant?.id || null,
            },
        })
        return getUserCartSummary(userId)
    }

    const memKey = `${product.id}::${targetVariant?.id || ''}`
    getMemCartMap(userId).set(memKey, {
        productId: product.id,
        variantId: targetVariant?.id || null,
        quantity,
    })
    return getUserCartSummary(userId)
}

export async function removeUserCartItem(userId, productId, variantId = null) {
    const prisma = await getPrisma()
    if (prisma) {
        const cart = await prisma.cart.findUnique({ where: { userId } })
        if (cart) {
            await prisma.cartItem.deleteMany({
                where: {
                    cartId: cart.id,
                    productId,
                    ...(variantId !== undefined && variantId !== null
                        ? { variantKey: String(variantId) }
                        : {}),
                },
            })
        }
        return getUserCartSummary(userId)
    }

    const memMap = getMemCartMap(userId)
    if (variantId !== undefined && variantId !== null) {
        memMap.delete(`${productId}::${variantId}`)
    } else {
        for (const key of [...memMap.keys()]) {
            if (key === productId || key.startsWith(`${productId}::`)) {
                memMap.delete(key)
            }
        }
    }
    return getUserCartSummary(userId)
}

export async function clearUserCart(userId) {
    const prisma = await getPrisma()
    if (prisma) {
        const cart = await prisma.cart.findUnique({ where: { userId } })
        if (cart) {
            await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
        }
        return getUserCartSummary(userId)
    }

    memCarts.delete(userId)
    return getUserCartSummary(userId)
}
