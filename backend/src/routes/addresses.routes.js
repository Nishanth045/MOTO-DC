import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { addresses } from '../data/store.js'

const router = Router()
const addressSchema = z.object({ label: z.string().trim().max(40).optional(), line1: z.string().trim().min(1).max(120), line2: z.string().trim().max(120).optional(), city: z.string().trim().min(1).max(80), state: z.string().trim().min(1).max(80), postalCode: z.string().trim().regex(/^\d{5,6}$/, 'Enter a valid postal code'), country: z.string().trim().length(2).default('IN') }).strict()

function ownedAddress(request) {
    const address = addresses.get(request.params.id)
    return address?.userId === request.auth.userId ? address : null
}

router.get('/', (request, response) => response.json({ success: true, data: [...addresses.values()].filter((address) => address.userId === request.auth.userId) }))

router.post('/', (request, response) => {
    const parsed = addressSchema.safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ success: false, error: { code: 'INVALID_ADDRESS', message: parsed.error.issues[0].message } })
    const address = { id: `address_${crypto.randomUUID()}`, userId: request.auth.userId, ...parsed.data, createdAt: new Date().toISOString() }
    addresses.set(address.id, address)
    response.status(201).json({ success: true, data: address })
})

router.get('/:id', (request, response) => {
    const address = ownedAddress(request)
    if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
    response.json({ success: true, data: address })
})

router.delete('/:id', (request, response) => {
    const address = ownedAddress(request)
    if (!address) return response.status(404).json({ success: false, error: { code: 'ADDRESS_NOT_FOUND', message: 'Address not found' } })
    addresses.delete(address.id)
    response.json({ success: true, data: address })
})

export default router