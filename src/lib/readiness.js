import { API_ORIGIN } from './apiOrigin.js'

// One bounded readiness check per page load or return after a long idle.
// Only this read is repeated. Never use a checkout or login to wake the server.
let pending
let lastUse = 0
async function wake() {
    const deadline = Date.now() + 75000
    const notice = setTimeout(() => {
        const status = document.getElementById('store-startup')
        if (status) status.hidden = false
    }, 3000)
    try {
        while (Date.now() < deadline) {
            try {
                const response = await fetch(API_ORIGIN + '/api/v1/ready', {
                    cache: 'no-store',
                    signal: AbortSignal.timeout(Math.max(1, Math.min(15000, deadline - Date.now()))),
                })
                // Older API versions can still serve requests during rollout.
                if (response.status === 404) return true
                if (response.ok && response.headers.get('content-type')?.includes('application/json')
                    && (await response.json()).ready === true) return true
                await response.body?.cancel()
            } catch { /* Render may close the connection while starting. */ }
            await new Promise(resolve => setTimeout(resolve, 2500))
        }
        return false
    } finally {
        clearTimeout(notice)
        const status = document.getElementById('store-startup')
        if (status) status.hidden = true
    }
}

export function ensureReady() {
    if (typeof document === 'undefined') return Promise.resolve(true)
    if (pending) return pending
    if (lastUse && Date.now() - lastUse < 14 * 60000) {
        lastUse = Date.now()
        return Promise.resolve(true)
    }
    pending = wake().then(ok => {
        lastUse = ok ? Date.now() : 0
        return ok
    }).finally(() => { pending = null })
    return pending
}

export async function beforeRequest(signal) {
    signal?.throwIfAborted()
    const ready = await ensureReady()
    signal?.throwIfAborted()
    if (!ready) {
        const error = new Error('The store is still starting. Please try again shortly.')
        error.code = 'NETWORK_ERROR'
        throw error
    }
}
