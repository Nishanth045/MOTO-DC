import { adminAuditLogs } from '../data/store.js'
import { getPrismaClient } from '../config/database.js'

/**
 * Admin Audit Log Service
 * Records sensitive administrative actions for security compliance.
 */

export async function recordAdminAudit({
  adminId = null,
  action, // PRODUCT_CREATED, PRODUCT_UPDATED, PRODUCT_DELETED, PRICE_CHANGED, STOCK_CHANGED, ORDER_STATUS_CHANGED, SETTINGS_CHANGED
  entity,
  entityId,
  oldValue = null,
  newValue = null,
  ipAddress = '127.0.0.1',
}) {
  const prisma = getPrismaClient()
  const logEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    adminId,
    action,
    entity,
    entityId: String(entityId),
    oldValue: typeof oldValue === 'object' && oldValue !== null ? JSON.stringify(oldValue) : (oldValue ? String(oldValue) : null),
    newValue: typeof newValue === 'object' && newValue !== null ? JSON.stringify(newValue) : (newValue ? String(newValue) : null),
    ipAddress,
    createdAt: new Date(),
  }

  if (prisma) {
    try {
      await prisma.adminAuditLog.create({
        data: {
          adminId,
          action,
          entity,
          entityId: logEntry.entityId,
          oldValue: logEntry.oldValue,
          newValue: logEntry.newValue,
          ipAddress,
        },
      })
    } catch (err) {
      console.warn('[AuditService] Prisma log write error:', err.message)
    }
  }

  adminAuditLogs.unshift(logEntry)
  return logEntry
}

export async function getAdminAuditLogs(limit = 50) {
  const prisma = getPrismaClient()
  if (prisma) {
    try {
      const logs = await prisma.adminAuditLog.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { admin: { select: { email: true, name: true, role: true } } },
      })
      if (logs.length > 0) {
        return logs.map((l) => ({
          id: l.id,
          admin_email: l.admin?.email || 'admin@motodc.co',
          action: l.action,
          entity: l.entity,
          entityId: l.entityId,
          oldValue: l.oldValue,
          newValue: l.newValue,
          ipAddress: l.ipAddress,
          createdAt: l.createdAt,
        }))
      }
    } catch {}
  }

  return adminAuditLogs.slice(0, limit)
}
