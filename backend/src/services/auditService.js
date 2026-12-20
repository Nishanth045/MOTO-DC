import { getPrisma } from '../data/prisma.js'
import { adminAuditLogs as memAuditLogs } from '../data/store.js'

export async function recordAuditLog({ actorId = null, actorEmail = null, action, resource, resourceId = null, details = null, ipAddress = null }) {
  try {
    const prisma = await getPrisma()
    if (prisma) {
      return await prisma.adminAuditLog.create({
        data: {
          actorId,
          actorEmail,
          action,
          resource,
          resourceId,
          details: details || undefined,
          ipAddress,
        },
      })
    }
    const entry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      actorId,
      actorEmail,
      action,
      resource,
      resourceId,
      details,
      ipAddress,
      createdAt: new Date().toISOString(),
    }
    memAuditLogs.unshift(entry)
    return entry
  } catch {
    return null
  }
}

export async function getAuditLogs({ page = 1, limit = 50, action, resource } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1)
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 50))
  const skip = (p - 1) * l

  const prisma = await prismaOrNullSafe()
  if (prisma) {
    const where = {}
    if (action) where.action = action
    if (resource) where.resource = resource
    const [items, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: l,
      }),
      prisma.adminAuditLog.count({ where }),
    ])
    return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
  }

  let items = [...memAuditLogs]
  if (action) items = items.filter((e) => e.action === action)
  if (resource) items = items.filter((e) => e.resource === resource)
  return {
    items: items.slice(skip, skip + l),
    total: items.length,
    page: p,
    limit: l,
    totalPages: Math.max(1, Math.ceil(items.length / l)),
  }
}

async function prismaOrNullSafe() {
  try {
    return await getPrisma()
  } catch {
    return null
  }
}
