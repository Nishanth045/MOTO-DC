/**
 * app.js — Express application setup.
 *
 * Scalability features:
 *   - Tiered, per-route rate limits so high-traffic public endpoints (product
 *     listings) are not choked by the same limits applied to sensitive auth
 *     endpoints (OTP requests).
 *   - Structured JSON body with a hard 100 kB cap to prevent payload attacks.
 *   - Deep /health endpoint that pings the database so load-balancers can
 *     route away from unhealthy instances.
 */

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { env } from './config/environment.js'
import productsRoutes from './routes/products.routes.js'
import cartRoutes from './routes/cart.routes.js'
import ordersRoutes from './routes/orders.routes.js'
import authRoutes from './routes/auth.routes.js'
import wishlistRoutes from './routes/wishlist.routes.js'
import adminRoutes from './routes/admin.routes.js'
import adminAuthRoutes from './routes/admin-auth.routes.js'
import profileRoutes from './routes/profile.routes.js'
import addressesRoutes from './routes/addresses.routes.js'
import reviewsRoutes from './routes/reviews.routes.js'
import { errorHandler, notFound } from './middleware/error.js'
import { requireCustomer } from './middleware/auth.js'
import { getPrisma } from './data/prisma.js'

export const app = express()

// ─── Core middleware ──────────────────────────────────────────────────────────

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
    origin: (origin, callback) => {
        // In development, allow any localhost/127.0.0.1 origin or matching CLIENT_ORIGIN
        if (!origin || env.NODE_ENV === 'development' || origin === env.CLIENT_ORIGIN) {
            callback(null, true)
        } else {
            callback(new Error('Blocked by CORS'))
        }
    },
    credentials: true,
}))
app.use(express.json({ limit: '100kb' }))

// ─── Rate limiters (skipped during tests) ────────────────────────────────────

const isTestEnv = env.NODE_ENV === 'test' || !!process.env.NODE_TEST_CONTEXT || process.env.npm_lifecycle_event === 'test'

if (!isTestEnv) {
    /**
     * Limiter factory — all limiters share the same in-memory store for now.
     * To make rate limiting work across multiple server instances, swap
     * `windowMs` store with a Redis adapter (e.g. rate-limit-redis).
     */
    function makeLimiter(options) {
        return rateLimit({
            standardHeaders: 'draft-7',
            legacyHeaders: false,
            ...options,
        })
    }

    // OTP request: 5 per 10 minutes per IP — throttle SMS/email costs
    const otpLimiter = makeLimiter({ windowMs: 10 * 60 * 1000, limit: 5 })

    // OTP verify / login: 10 attempts per 5 minutes per IP — brute-force guard
    const authLimiter = makeLimiter({ windowMs: 5 * 60 * 1000, limit: 10 })

    // Admin login: very strict — 5 per 15 min per IP
    const adminLoginLimiter = makeLimiter({ windowMs: 15 * 60 * 1000, limit: 5 })

    // Admin OTP verify: 10 per 5 min per IP
    const adminOtpLimiter = makeLimiter({ windowMs: 5 * 60 * 1000, limit: 10 })

    // Admin OTP resend: 3 per 10 min per IP
    const adminResendLimiter = makeLimiter({ windowMs: 10 * 60 * 1000, limit: 3 })

    // Checkout: 20 per minute per IP — prevent cart-spam bots
    const checkoutLimiter = makeLimiter({ windowMs: 60 * 1000, limit: 20 })

    // Product listings: generous limit — these are cacheable reads
    const readLimiter = makeLimiter({ windowMs: 60 * 1000, limit: 300 })

    // Default catch-all: 120 per minute
    const defaultLimiter = makeLimiter({ windowMs: 60 * 1000, limit: 120 })

    app.use('/api/v1/auth/otp', otpLimiter)
    app.use('/api/v1/auth/email-otp', otpLimiter)
    app.use('/api/v1/auth/verify', authLimiter)
    app.use('/api/v1/auth/login', authLimiter)
    app.use('/api/v1/orders', checkoutLimiter)
    app.use('/api/v1/products', readLimiter)

    // Admin auth — strictest limits
    app.use('/api/admin/auth/login', adminLoginLimiter)
    app.use('/api/admin/auth/verify-otp', adminOtpLimiter)
    app.use('/api/admin/auth/resend-otp', adminResendLimiter)
    app.use('/api/v1/admin/auth/login', adminLoginLimiter)
    app.use('/api/v1/admin/auth/verify-otp', adminOtpLimiter)
    app.use('/api/v1/admin/auth/resend-otp', adminResendLimiter)

    // Apply default limiter to everything else
    app.use(defaultLimiter)
}

// ─── Health check ─────────────────────────────────────────────────────────────

app.get('/health', async (request, response) => {
    const startMs = Date.now()
    let dbStatus = 'not_configured'
    let dbLatencyMs = null

    try {
        const prisma = await getPrisma()
        if (prisma) {
            await prisma.$queryRaw`SELECT 1`
            dbLatencyMs = Date.now() - startMs
            dbStatus = 'connected'
        }
    } catch {
        dbStatus = 'error'
    }

    const healthy = dbStatus !== 'error'
    response.status(healthy ? 200 : 503).json({
        success: healthy,
        data: {
            service: 'moto-dc-api',
            status: healthy ? 'ok' : 'degraded',
            environment: env.NODE_ENV,
            uptime: Math.floor(process.uptime()),
            db: { status: dbStatus, latencyMs: dbLatencyMs },
            timestamp: new Date().toISOString(),
        },
    })
})

// ─── API routes ──────────────────────────────────────────────────────────────

// Public Customer APIs
app.use('/api/v1/products', productsRoutes)
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/cart', requireCustomer, cartRoutes)
app.use('/api/v1/wishlist', requireCustomer, wishlistRoutes)
app.use('/api/v1/orders', requireCustomer, ordersRoutes)
app.use('/api/v1/profile', requireCustomer, profileRoutes)
app.use('/api/v1/addresses', requireCustomer, addressesRoutes)
app.use('/api/v1/reviews', requireCustomer, reviewsRoutes)

// Dedicated Admin Authentication Routes (mounted before adminRoutes)
app.use('/api/v1/admin/auth', adminAuthRoutes)
app.use('/api/admin/auth', adminAuthRoutes)

// Protected Admin API Routes (strictly require ADMIN or SUPER_ADMIN role)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/admin', adminRoutes)

// Legacy aliases (kept for backward compatibility)
app.use('/api/products', productsRoutes)
app.use('/api/auth', authRoutes)

// ─── Error handling ──────────────────────────────────────────────────────────

app.use(notFound)
app.use(errorHandler)
