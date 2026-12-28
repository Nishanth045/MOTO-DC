import { beforeRequest } from './readiness.js'

const TEMPORARY_STATUSES = new Set([502, 503, 504])

function pause(ms, signal) {
    return new Promise((resolve, reject) => {
        signal?.throwIfAborted()
        const onAbort = () => {
            clearTimeout(timer)
            reject(signal.reason)
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort)
            resolve()
        }, ms)
        signal?.addEventListener('abort', onAbort, { once: true })
    })
}

// Read requests can recover from a sleeping server. Never replay a write:
// an interrupted checkout or OTP request might already have reached the server.
export async function storeFetch(url, options = {}) {
    if (typeof document !== "undefined") await beforeRequest(options.signal)
    const canRetry = ['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())
    const attempts = canRetry ? 3 : 1
    for (let attempt = 0; attempt < attempts; attempt += 1) {
        options.signal?.throwIfAborted()
        const controller = new AbortController()
        const onAbort = () => controller.abort(options.signal.reason)
        options.signal?.addEventListener('abort', onAbort, { once: true })
        const timer = canRetry ? setTimeout(() => controller.abort(), 20000) : null
        try {
            const response = await fetch(url, { ...options, signal: controller.signal })
            // A hosting wake-up page can be HTML with a 200 status, not API data.
            if (response.ok && response.status !== 204 && (options.method || 'GET').toUpperCase() !== 'HEAD' && !response.headers.get('content-type')?.includes('application/json')) {
                await response.body?.cancel()
                throw new Error('The store returned an unexpected response.')
            }
            if (!canRetry || !TEMPORARY_STATUSES.has(response.status) || attempt === attempts - 1) return response
            await response.body?.cancel()
        } catch (cause) {
            if (options.signal?.aborted) throw options.signal.reason
            if (attempt === attempts - 1) {
                const error = new Error('The store server is taking longer to respond. Please try again shortly.', { cause })
                error.code = 'NETWORK_ERROR'
                throw error
            }
        } finally {
            clearTimeout(timer)
            options.signal?.removeEventListener('abort', onAbort)
        }
        await pause(2000 * (attempt + 1), options.signal)
    }
}
