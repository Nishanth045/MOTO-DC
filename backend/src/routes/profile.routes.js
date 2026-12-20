import { Router } from 'express'
import { z } from 'zod'
import { users } from '../data/store.js'
import { getPrisma } from '../data/prisma.js'

const router = Router()

const profileSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    phone: z.string().trim().regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid phone number').optional(),
}).strict()

router.get('/', async (request, response, next) => {
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const user = await prisma.user.findUnique({
                where: { id: request.auth.userId },
                select: { id: true, email: true, phone: true, name: true, role: true, status: true, lastLoginAt: true, createdAt: true },
            })
            if (!user) return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } })
            return response.json({ success: true, data: { ...user, role: request.auth.role } })
        }
        const user = [...users.values()].find((item) => item.id === request.auth.userId)
        if (!user) return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } })
        const { passwordHash: _passwordHash, ...safeUser } = user
        response.json({ success: true, data: { ...safeUser, role: request.auth.role } })
    } catch (error) {
        next(error)
    }
})

router.patch('/', async (request, response, next) => {
    const parsed = profileSchema.safeParse(request.body)
    if (!parsed.success) {
        return response.status(400).json({ success: false, error: { code: 'INVALID_PROFILE', message: parsed.error.issues[0].message } })
    }
    try {
        const prisma = await getPrisma()
        if (prisma) {
            const updated = await prisma.user.update({
                where: { id: request.auth.userId },
                data: {
                    ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
                    ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
                },
                select: { id: true, email: true, phone: true, name: true, role: true, status: true, createdAt: true },
            })
            return response.json({ success: true, data: { ...updated, role: request.auth.role } })
        }
        const user = [...users.values()].find((item) => item.id === request.auth.userId)
        if (!user) return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } })
        Object.assign(user, parsed.data)
        const { passwordHash: _passwordHash, ...safeUser } = user
        response.json({ success: true, data: { ...safeUser, role: request.auth.role } })
    } catch (error) {
        next(error)
    }
})

export default router
