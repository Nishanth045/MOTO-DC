import assert from 'node:assert/strict'
import { test } from 'node:test'
import { app } from '../src/app.js'
import { refreshTokens } from '../src/data/store.js'

test('a session-store outage is not reported as an invalid refresh token', async (t) => {
    const server = app.listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    t.after(() => server.close())
    t.mock.method(refreshTokens, 'get', () => { throw new Error('Session storage unavailable') })
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: 'test-refresh-token-long-enough' }),
    })
    assert.equal(response.status, 500)
    assert.notEqual((await response.json()).error.code, 'INVALID_REFRESH_TOKEN')
})

test('startup returns an uncached readiness result without exposing database details', async (t) => {
    const server = app.listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    t.after(() => server.close())
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/ready')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { ready: true })
})
