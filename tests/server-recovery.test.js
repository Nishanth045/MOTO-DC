import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { storeFetch } from '../src/lib/storeFetch.js'
import { refreshAccessToken, apiRequest } from '../src/lib/api.js'
import { adminGetMe } from '../src/lib/adminApi.js'

function session(t) {
    const values = new Map([
        ['moto-dc-access-token', 'existing-access'],
        ['moto-dc-refresh-token', 'existing-refresh-token-123456789'],
        ['moto-dc-account', JSON.stringify({ role: 'ADMIN' })],
    ])
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: (key) => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    } })
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'localStorage', original)
        else delete globalThis.localStorage
    })
    return values
}

async function advance(t, milliseconds) {
    await setImmediate()
    t.mock.timers.tick(milliseconds)
    await setImmediate()
}

test('catalog reads recover from a network failure and a 503', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let calls = 0
    t.mock.method(globalThis, 'fetch', async () => {
        calls += 1
        if (calls === 1) throw new TypeError('Failed to fetch')
        if (calls === 2) return new Response(null, { status: 503 })
        return Response.json({ data: { items: [] } })
    })
    session(t)
    const result = apiRequest('/api/v1/products')
    await advance(t, 2000)
    await advance(t, 4000)
    assert.deepEqual(await result, { items: [] })
    assert.equal(calls, 3)
})

test('admin verification stops after three unavailable responses without clearing the session', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const values = session(t)
    const mocked = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 502 }))
    const rejected = assert.rejects(adminGetMe(), { status: 502 })
    await advance(t, 2000)
    await advance(t, 4000)
    await rejected
    assert.equal(mocked.mock.callCount(), 3)
    assert.equal(values.size, 3)
})

test('a stalled read times out and can recover', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let calls = 0
    t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
        if (++calls > 1) return Response.json({ ok: true })
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
    })
    const result = storeFetch('/api/v1/products')
    await advance(t, 20000)
    await advance(t, 2000)
    assert.equal((await result).status, 200)
    assert.equal(calls, 2)
})

test('a hosting wake-up page is retried instead of being mistaken for an empty catalog', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let calls = 0
    t.mock.method(globalThis, 'fetch', async () => ++calls === 1
        ? new Response('<html>Application loading</html>', { headers: { 'content-type': 'text/html' } })
        : Response.json({ data: { items: [{ id: 'real-product' }] } }))
    session(t)
    const result = apiRequest('/api/v1/products')
    await advance(t, 2000)
    assert.deepEqual(await result, { items: [{ id: 'real-product' }] })
    assert.equal(calls, 2)
})

test('aborting during retry delay cancels the remaining attempts', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const controller = new AbortController()
    const mocked = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
    const rejected = assert.rejects(storeFetch('/api/v1/products', { signal: controller.signal }), { name: 'AbortError' })
    await setImmediate()
    controller.abort()
    await rejected
    await advance(t, 10000)
    assert.equal(mocked.mock.callCount(), 1)
})

test('authentication failures are returned immediately', async (t) => {
    for (const status of [400, 401, 403, 404, 429]) {
        const mocked = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status }))
        assert.equal((await storeFetch('/api/admin/auth/me')).status, status)
        assert.equal(mocked.mock.callCount(), 1)
        mocked.mock.restore()
    }
})

test('writes are never replayed after an unavailable response or interrupted connection', async (t) => {
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
        let calls = 0
        const mocked = t.mock.method(globalThis, 'fetch', async () => {
            calls += 1
            if (calls === 1) return new Response(null, { status: 503 })
            throw new TypeError('Failed to fetch')
        })
        assert.equal((await storeFetch('/api/v1/orders', { method })).status, 503)
        assert.equal(calls, 1)
        await assert.rejects(storeFetch('/api/v1/orders', { method }), { code: 'NETWORK_ERROR' })
        assert.equal(calls, 2)
        mocked.mock.restore()
    }
})

test('session refresh preserves credentials during server and connection failures', async (t) => {
    const values = session(t)
    for (const status of [500, 502, 503]) {
        const mocked = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status }))
        await assert.rejects(refreshAccessToken(), { status })
        assert.equal(values.size, 3)
        assert.equal(mocked.mock.callCount(), 1)
        mocked.mock.restore()
    }
    t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
    await assert.rejects(refreshAccessToken(), { code: 'NETWORK_ERROR' })
    assert.equal(values.size, 3)
})

test('an explicitly rejected refresh clears the expired session', async (t) => {
    const values = session(t)
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }))
    assert.equal(await refreshAccessToken(), null)
    assert.equal(values.size, 0)
})

test('concurrent refreshes share one request and retain rotated credentials', async (t) => {
    const values = session(t)
    const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: {
        accessToken: 'new-access', refreshToken: 'new-refresh', user: { role: 'CUSTOMER' },
    } }))
    assert.deepEqual(await Promise.all([refreshAccessToken(), refreshAccessToken()]), ['new-access', 'new-access'])
    assert.equal(mocked.mock.callCount(), 1)
    assert.equal(values.get('moto-dc-refresh-token'), 'new-refresh')
})
