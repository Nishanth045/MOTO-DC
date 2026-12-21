import { getPrisma } from '../data/prisma.js'
import { dbUpdateOrderStatus } from './db.service.js'
import { products } from '../data/store.js'

function conflict() {
    throw Object.assign(new Error('Order status changed. Refresh the order before continuing.'), {
        statusCode: 409, code: 'ORDER_CHANGED',
    })
}

// The same inventory reservation belongs to both the admin and customer views.
// Claim it once, in the transaction that returns stock and closes the payment.
export async function closeOrder(order, { status, actorId, note, gatewayRefund }) {
    if (!['CANCELLED', 'REFUNDED'].includes(status)) throw new Error('Unknown closure type')
    if (['CANCELLED', 'REFUNDED'].includes(order.status)) conflict()
    if (status === 'CANCELLED' && (order.payment?.status === 'CAPTURED' ||
        !['PAYMENT_PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status))) conflict()
    const prisma = await getPrisma()
    if (!prisma) {
        const updated = await dbUpdateOrderStatus(order.id, status, { note })
        for (const item of order.items) {
            const product = products.find(p => p.id === item.productId)
            if (!product) continue
            const variant = item.variantId && product.variants?.find(v => v.id === item.variantId)
            if (variant) {
                variant.stock += item.quantity
                product.stock = product.variants.filter(v => (v.status || 'ACTIVE') === 'ACTIVE')
                    .reduce((total, v) => total + v.stock, 0)
            } else product.stock += item.quantity
        }
        if (updated.payment) updated.payment.status = status
        return updated
    }

    return prisma.$transaction(async tx => {
        const claim = await tx.order.updateMany({
            where: { id: order.id, status: order.status, userId: order.userId },
            data: { status, statusHistory: [
                ...(Array.isArray(order.statusHistory) ? order.statusHistory : []),
                { status, note, timestamp: new Date().toISOString() },
            ] },
        })
        if (claim.count !== 1) conflict()
        for (const item of order.items) {
            // Lock the parent before aggregating active variants.
            const parent = await tx.product.update({
                where: { id: item.productId },
                data: { stock: { increment: item.variantId ? 0 : item.quantity } },
            })
            let newStock = parent.stock
            let previousStock = newStock - item.quantity
            if (item.variantId) {
                await tx.productVariant.update({
                    where: { id: item.variantId, productId: parent.id },
                    data: { stock: { increment: item.quantity } },
                })
                const sum = await tx.productVariant.aggregate({
                    where: { productId: parent.id, status: 'ACTIVE' }, _sum: { stock: true },
                })
                previousStock = parent.stock
                newStock = sum._sum.stock ?? 0
                await tx.product.update({ where: { id: parent.id }, data: { stock: newStock } })
            }
            await tx.inventoryTransaction.create({ data: {
                productId: parent.id, delta: newStock - previousStock, previousStock, newStock,
                reason: status === 'REFUNDED' ? 'ORDER_REFUND_RESTORE' : 'ORDER_CANCELLED_RESTORE',
                actorId, referenceId: order.number,
            } })
        }
        if (order.payment) {
            const payment = await tx.payment.updateMany({
                where: { id: order.payment.id, status: order.payment.status },
                data: { status, ...(gatewayRefund ? { rawPayload: gatewayRefund } : {}) },
            })
            if (payment.count !== 1) conflict()
        }
        return tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } })
    }, { maxWait: 10000, timeout: 25000 })
}
