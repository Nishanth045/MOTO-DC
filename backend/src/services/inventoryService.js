import { products, inventoryTransactions } from '../data/store.js'
import { getPrismaClient } from '../config/database.js'

/**
 * Inventory Service
 * Manages atomic stock updates, transaction logs, and low-stock alerts.
 */

export async function getLowStockAlerts(threshold = 5) {
  const prisma = getPrismaClient()
  if (prisma) {
    try {
      const lowStockProducts = await prisma.product.findMany({
        where: {
          isDeleted: false,
          stock: { lte: threshold },
        },
        include: { images: true, category: true },
        orderBy: { stock: 'asc' },
      })

      return lowStockProducts.map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        brand: p.brand,
        stock: p.stock,
        category: p.category?.name || 'General',
        isOutOfStock: p.stock === 0,
        alertLevel: p.stock === 0 ? 'CRITICAL' : 'WARNING',
      }))
    } catch {}
  }

  return products
    .filter((p) => !p.isDeleted && p.stock <= threshold)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      stock: p.stock,
      category: p.category_name || p.category,
      isOutOfStock: p.stock === 0,
      alertLevel: p.stock === 0 ? 'CRITICAL' : 'WARNING',
    }))
}

export async function recordInventoryTransaction({
  productId,
  type, // PURCHASE, SALE, RETURN, DAMAGED, MANUAL_ADJUSTMENT
  previousStock,
  quantity,
  newStock,
  reason,
  adminId = null,
}) {
  const prisma = getPrismaClient()
  const txRecord = {
    id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    productId,
    type,
    previousStock,
    quantity,
    newStock,
    reason: reason || `Inventory modification via ${type}`,
    adminId,
    createdAt: new Date(),
  }

  if (prisma) {
    try {
      await prisma.inventoryTransaction.create({
        data: {
          productId,
          type,
          previousStock,
          quantity,
          newStock,
          reason: txRecord.reason,
          adminId,
        },
      })
    } catch (err) {
      console.warn('[InventoryService] Prisma log write error:', err.message)
    }
  }

  inventoryTransactions.unshift(txRecord)
  return txRecord
}

export async function adjustProductStock({ productId, newStock, reason, adminId }) {
  const stockVal = Math.max(0, parseInt(newStock, 10))
  const prisma = getPrismaClient()

  let prevStock = 0
  const product = products.find((p) => p.id === productId || p.product_id == productId)
  if (product) {
    prevStock = product.stock
    product.stock = stockVal
    product.stock_quantity = stockVal
    product.status = stockVal === 0 ? 'OUT_OF_STOCK' : 'ACTIVE'
  }

  if (prisma) {
    try {
      const dbProd = await prisma.product.findUnique({ where: { id: productId } })
      if (dbProd) {
        prevStock = dbProd.stock
        await prisma.product.update({
          where: { id: productId },
          data: {
            stock: stockVal,
            status: stockVal === 0 ? 'OUT_OF_STOCK' : 'ACTIVE',
          },
        })
      }
    } catch (err) {
      console.warn('[InventoryService] Prisma update error:', err.message)
    }
  }

  const delta = stockVal - prevStock
  const txType = delta > 0 ? 'PURCHASE' : 'MANUAL_ADJUSTMENT'

  await recordInventoryTransaction({
    productId,
    type: txType,
    previousStock: prevStock,
    quantity: delta,
    newStock: stockVal,
    reason: reason || 'Manual stock adjustment from Admin Inventory panel',
    adminId,
  })

  return { productId, previousStock: prevStock, newStock: stockVal }
}

export async function getRecentInventoryTransactions(limit = 20) {
  const prisma = getPrismaClient()
  if (prisma) {
    try {
      const txs = await prisma.inventoryTransaction.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { product: true },
      })
      if (txs.length > 0) {
        return txs.map((t) => ({
          id: t.id,
          product_name: t.product?.name || t.productId,
          type: t.type,
          previousStock: t.previousStock,
          quantity: t.quantity,
          newStock: t.newStock,
          reason: t.reason,
          adminId: t.adminId,
          createdAt: t.createdAt,
        }))
      }
    } catch {}
  }

  return inventoryTransactions.slice(0, limit)
}
