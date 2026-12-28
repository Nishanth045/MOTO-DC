/**
 * server.js — HTTP server entry point.
 *
 * Starts the Express app and schedules background housekeeping tasks
 * that run inside the server process (no separate worker required).
 */

import { app } from './app.js'
import { env } from './config/environment.js'
import { purgeExpiredTokens } from './services/auth.service.js'

import { getPrisma } from './data/prisma.js'

// Connect in parallel with server startup. Requests reuse the in-flight promise.
if (env.USE_DATABASE) {
    getPrisma().catch(() => console.warn('[startup] Database unavailable, will retry on demand'))
}

const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(JSON.stringify({
        level: 'info',
        timestamp: new Date().toISOString(),
        message: `Moto DC API listening on http://localhost:${env.PORT}`,
        environment: env.NODE_ENV,
    }))
})

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`[server] Port ${env.PORT} is already in use by another process. Please close it or set PORT in backend/.env`)
    } else {
        console.error('[server] Startup error:', err.message)
    }
})

// ─── Housekeeping: purge expired OTPs + revoked refresh tokens ───────────────
// Runs every hour; safe to call even when the DB is not configured.
const PURGE_INTERVAL_MS = 60 * 60 * 1000
setInterval(async () => {
    try {
        const result = await purgeExpiredTokens()
        if (result) {
            console.log(JSON.stringify({
                level: 'info',
                timestamp: new Date().toISOString(),
                message: 'Housekeeping: expired tokens purged',
                ...result,
            }))
        }
    } catch (err) {
        console.error(JSON.stringify({ level: 'error', timestamp: new Date().toISOString(), message: err.message }))
    }
}, PURGE_INTERVAL_MS).unref() // .unref() ensures this timer doesn't prevent clean shutdown

// ─── Graceful shutdown ────────────────────────────────────────────────────────
function shutdown(signal) {
    console.log(JSON.stringify({ level: 'info', timestamp: new Date().toISOString(), message: `${signal} received — shutting down` }))
    server.close(() => {
        console.log(JSON.stringify({ level: 'info', timestamp: new Date().toISOString(), message: 'HTTP server closed' }))
        process.exit(0)
    })
    // Force exit if shutdown takes more than 10 s
    setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
