import { dbGetStoreSettings } from './db.service.js'

export async function isCodEnabled() {
    const { items } = await dbGetStoreSettings('payment_methods')
    if (!Array.isArray(items) || !items.length) return true
    return items.some((method) => method.type === 'COD' && method.enabled === true)
}
