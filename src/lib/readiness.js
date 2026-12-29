import { API_ORIGIN } from './apiOrigin.js'

// One bounded readiness check per page load or return after a long idle.
// Only this read is repeated. Never use a checkout or login to wake the server.
let pending
// A cached connection may go idle even while customers browse other pages.
let lastReadyAt = 0
async function wake() {
    const deadline = Date.now() + 75000
    const notice = setTimeout(() => {
        const status = document.getElementById('store-startup')
        if (status) status.hidden = false
    }, 3000)
    try {
        while (Date.now() < deadline) {
            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), Math.max(1, Math.min(15000, deadline - Date.now())))
            try {
                const response = await fetch(API_ORIGIN + '/api/v1/ready', {
                    cache: 'no-store',
                    signal: controller.signal,
                })
                // Older API versions can still serve requests during rollout.
                if (response.status === 404) return true
                if (response.ok && response.headers.get('content-type')?.includes('application/json')
                    && (await response.json()).ready === true) return true
                await response.body?.cancel()
            } catch { /* Render may close the connection while starting. */ }
            finally { clearTimeout(timer) }
            const remaining = deadline - Date.now()
            if (remaining > 0) await new Promise(resolve => setTimeout(resolve, Math.min(2500, remaining)))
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
    if (lastReadyAt && Date.now() - lastReadyAt < 4 * 60000) {
        return Promise.resolve(true)
    }
    pending = wake().then(ok => {
        lastReadyAt = ok ? Date.now() : 0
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
