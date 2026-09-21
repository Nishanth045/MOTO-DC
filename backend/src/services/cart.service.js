import { carts, products } from '../data/store.js'

export function getCart(userId) {
    if (!carts.has(userId)) carts.set(userId, new Map())
    return carts.get(userId)
}

export function calculateCart(userId) {
    const cart = getCart(userId)
    const items = [...cart.entries()]
        .map(([productId, quantity]) => ({ product: products.find((item) => item.id === productId && !item.isDeleted), quantity }))
        .filter((item) => item.product)
    const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
    const tax = Math.round(subtotal * 0.18)
    const shipping = subtotal > 500000 || subtotal === 0 ? 0 : 15000
    return { items, subtotal, tax, shipping, total: subtotal + tax + shipping, currency: 'INR' }
}

/** Find a product for storefront/cart display – respects soft-delete. */
export function findProduct(productId) {
    return products.find((item) => item.id === productId && !item.isDeleted)
}

/**
 * Find a product by ID regardless of soft-delete status.
 * Used ONLY at order-creation time to read the authoritative price from the
 * database so that we never trust the client and never lose historical pricing
 * even when an admin deletes the product concurrently.
 */
export function findProductById(productId) {
    return products.find((item) => item.id === productId)
}
