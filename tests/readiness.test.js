import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { storeFetch } from '../src/lib/storeFetch.js'

test('one startup sequence protects concurrent requests and does not replay checkout', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const notice = { hidden: true }
    globalThis.document = { getElementById: () => notice }
    t.after(() => { delete globalThis.document })
    let probes = 0
    const sent = []
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (url === '/api/v1/ready') {
            probes++
            if (probes === 1) return new Response('<html>Starting</html>')
            if (probes === 2) return new Response(null, { status: 503 })
            return Response.json({ ready: true })
        }
        sent.push([url, options.method])
        return Response.json({}, { status: options.method === 'POST' ? 503 : 200 })
    })
    const controller = new AbortController()
    const checkout = storeFetch('/orders', { method: 'POST' })
    const read = storeFetch('/products', { method: 'GET' })
    const stopped = assert.rejects(storeFetch('/otp', { method: 'POST', signal: controller.signal }), { name: 'AbortError' })
    controller.abort()
    await setImmediate()
    assert.equal(probes, 1)
    t.mock.timers.tick(3000)
    await setImmediate()
    assert.equal(notice.hidden, false)
    assert.equal(sent.length, 0)
    t.mock.timers.tick(2500)
    await setImmediate()
    assert.equal((await checkout).status, 503)
    assert.equal((await read).status, 200)
    await stopped
    assert.equal(notice.hidden, true)
    assert.equal(probes, 3)
    assert.deepEqual(sent, [['/orders','POST'],['/products','GET']])
})
