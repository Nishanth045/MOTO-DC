/**
 * prisma.js — singleton Prisma client with connection pool configuration.
 *
 * A single PrismaClient is reused across the entire process lifetime.
 * Connection pool size defaults to (2 × CPU count + 1) which Prisma
 * recommends for Node.js. Override via DATABASE_CONNECTION_LIMIT env var.
 *
 * For PgBouncer / Supabase, set DATABASE_URL with ?pgbouncer=true&connection_limit=1
 */

import { env } from '../config/environment.js'

export const mysqlActive = process.env.MOTODC_ENGINE === 'mysql'
export const searchMode = mysqlActive ? {} : {mode:'insensitive'}
const databaseUrl = mysqlActive ? process.env.MOTODC_MYSQL_URL : env.DATABASE_URL
if (mysqlActive && (!databaseUrl?.startsWith('mysql://') || new URL(databaseUrl).searchParams.get('sslaccept') !== 'strict' || !env.USE_DATABASE)) {
    throw new Error('Missing strict MySQL configuration')
}
let _prisma = null
let _connectPromise = null

function normalizeDatabaseUrl(rawUrl) {
    try {
        const u = new URL(rawUrl)
        if (u.hostname.includes('pooler.supabase.com')) {
            if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', '3')
            if (!u.searchParams.has('pool_timeout')) u.searchParams.set('pool_timeout', '20')
            if (!u.searchParams.has('connect_timeout')) u.searchParams.set('connect_timeout', '15')
            if (u.port === '6543' && !u.searchParams.has('pgbouncer')) {
                u.searchParams.set('pgbouncer', 'true')
            }
        }
        return u.toString()
    } catch {
        return rawUrl
    }
}

export async function getPrisma() {
    // Never connect during test runs — tests use the in-memory store.
    if (
        !databaseUrl ||
        !env.USE_DATABASE ||
        env.NODE_ENV === 'test' ||
        process.argv.includes('--test') ||
        process.env.NODE_TEST_CONTEXT
    ) {
        return null
    }

    if (_prisma) return _prisma

    if (!_connectPromise) {
        _connectPromise = (async () => {
            const { PrismaClient } = mysqlActive
                ? (await import('../../node_modules/.motodc-mysql/index.js')).default
                : await import('@prisma/client')
            const client = new PrismaClient({
                log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
                datasources: {
                    db: {
                        url: normalizeDatabaseUrl(databaseUrl),
                    },
                },
            })

            try {
                await client.$connect()
            } catch (firstErr) {
                await new Promise((r) => setTimeout(r, 600))
                try {
                    await client.$connect()
                } catch (err) {
                    console.error('[prisma] Failed to connect to database:', err.message)
                    await client.$disconnect().catch(() => {})
                    throw err
                }
            }

            _prisma = client
            for (const signal of ['SIGINT', 'SIGTERM']) {
                process.once(signal, async () => {
                    if (_prisma) {
                        await _prisma.$disconnect().catch(() => {})
                        _prisma = null
                    }
                })
            }
            return _prisma
        })().finally(() => {
            _connectPromise = null
        })
    }

    return _connectPromise
}

/**
 * Returns the Prisma client or throws if the database is not reachable.
 * Use this in routes that REQUIRE a live DB (production only).
 */
export async function requirePrisma() {
    const prisma = await getPrisma()
    if (!prisma) {
        const err = new Error('Database is not configured or not reachable')
        err.statusCode = 503
        err.code = 'DB_UNAVAILABLE'
        throw err
    }
    return prisma
}
