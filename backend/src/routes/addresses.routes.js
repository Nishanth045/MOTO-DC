import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { addresses } from '../data/store.js'
import { getPrisma } from '../data/prisma.js'

const router = Router()

const addressSchema = z.object({
    label: z.string().trim().max(40).optional(),
    name: z.string().trim().max(80).optional(),
    phone: z.string().trim().max(20).optional(),
    line1: z.string().trim().min(1).max(120),
    line2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(1).max(80),
    state: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().regex(/^\d{5,6}$/, 'Enter a valid postal code'),
    country: z.string().trim().length(2).default('IN'),
    isDefault: z.boolean().optional(),
}).strict()

function ownedMemAddress(request) {
    const address = addresses.get(request.params.id)
    return address?.userId === request.auth.userId ? address : null
}

router.get('/', async (request, response, next) => {
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const items = await prisma.address.findMany({
                where: { userId: request.auth.userId },
                orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
            })
            return response.json({ success: true, data: items })
        }
        response.json({ success: true, data: [...addresses.values()].filter((a) => a.userId === request.auth.userId) })
    } catch (error) {
        next(error)
    }
})

router.post('/', async (request, response, next) => {
    const parsed = addressSchema.safeParse(request.body)
    if (!parsed.success) {
        return response.status(400).json({ success: false, error: { code: 'INVALID_ADDRESS', message: parsed.error.issues[0].message } })
    }
    try {
        const userId = request.auth.userId
        const prisma = await getPrisma()
        if (prisma) {
            const created = await prisma.$transaction(async (tx) => {
                if (parsed.data.isDefault) {
                    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } })
                }
                return tx.address.create({
                    data: {
                        userId,
                        label: parsed.data.label || null,
                        name: parsed.data.name || null,
                        phone: parsed.data.phone || null,
                        line1: parsed.data.line1,
                        line2: parsed.data.line2 || null,
                        city: parsed.data.city,
                        state: parsed.data.state,
                        postalCode: parsed.data.postalCode,
                        country: parsed.data.country || 'IN',
                        isDefault: Boolean(parsed.data.isDefault),
                    },
                })
            }, { maxWait: 10_000, timeout: 25_000 })
            return response.status(201).json({ success: true, data: created })
        }

        const address = { id: `address_${crypto.randomUUID()}`, userId, ...parsed.data, createdAt: new Date().toISOString() }
        addresses.set(address.id, address)
        response.status(201).json({ success: true, data: address })
    } catch (error) {
        next(error)
    }
})

router.get('/:id', async (request, response, next) => {
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const address = await prisma.address.findFirst({ where: { id: request.params.id, userId: request.auth.userId } })
            if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
            return response.json({ success: true, data: address })
        }
        const address = ownedMemAddress(request)
        if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
        response.json({ success: true, data: address })
    } catch (error) {
        next(error)
    }
})

router.put('/:id', async (request, response, next) => {
    const parsed = addressSchema.partial().safeParse(request.body)
    if (!parsed.success) {
        return response.status(400).json({ success: false, error: { code: 'INVALID_ADDRESS', message: parsed.error.issues[0].message } })
    }
    try {
        const userId = request.auth.userId
        const prisma = await getPrisma()
        if (prisma) {
            const existing = await prisma.address.findFirst({ where: { id: request.params.id, userId } })
            if (!existing) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
            const updated = await prisma.$transaction(async (tx) => {
                if (parsed.data.isDefault) {
                    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } })
                }
                return tx.address.update({ where: { id: existing.id }, data: parsed.data })
            }, { maxWait: 10_000, timeout: 25_000 })
            return response.json({ success: true, data: updated })
        }
        const address = ownedMemAddress(request)
        if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
        Object.assign(address, parsed.data)
        response.json({ success: true, data: address })
    } catch (error) {
        next(error)
    }
})

router.delete('/:id', async (request, response, next) => {
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const existing = await prisma.address.findFirst({ where: { id: request.params.id, userId: request.auth.userId } })
            if (!existing) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
            await prisma.address.delete({ where: { id: existing.id } })
            return response.json({ success: true, data: existing })
        }
        const address = ownedMemAddress(request)
        if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
        addresses.delete(address.id)
        response.json({ success: true, data: address })
    } catch (error) {
        next(error)
    }
})

export default router
