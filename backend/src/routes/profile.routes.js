import { Router } from 'express'
import { z } from 'zod'
import { users } from '../data/store.js'

const router = Router()
const profileSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict()

router.get('/', (request, response) => {
    const user = [...users.values()].find((item) => item.id === request.auth.userId)
    if (!user) return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } })
    const { passwordHash, ...safeUser } = user
    response.json({ success: true, data: safeUser })
})

router.patch('/', (request, response) => {
    const parsed = profileSchema.safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_PROFILE', message: parsed.error.issues[0].message } })
    const user = [...users.values()].find((item) => item.id === request.auth.userId)
    if (!user) return response.status(404).json({ success: false, error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } })
    user.name = parsed.data.name
    const { passwordHash, ...safeUser } = user
    response.json({ success: true, data: safeUser })
})

export default router