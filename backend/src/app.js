/**
 * app.js — Express application setup with security headers, rate limiting, CORS, and mounted API routes.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { env, isTestEnvironment } from './config/environment.js'
import productsRoutes from './routes/products.routes.js'
import bikeRoutes from './routes/bikeRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import heroBannerRoutes from './routes/heroBannerRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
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
import { getPrisma, mysqlActive } from './data/prisma.js'

export const app = express()

// ─── Security headers, CORS & JSON parsing ───────────────────────────────────

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', 'ws:', 'wss:'],
            frameSrc: ["'self'", 'https://api.razorpay.com'],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: null,
        },
    },
}))

const allowedOrigins = env.CLIENT_ORIGIN
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)

app.use(cors((request, callback) => {
    const origin = request.headers.origin
    if (!origin) return callback(null, { origin: true, credentials: true })

    const forwardedHost = request.get('x-forwarded-host') || request.get('host')
    const forwardedProto = request.get('x-forwarded-proto')?.split(',')[0]?.trim() || request.protocol
    const requestOrigin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : ''
    const renderOrigin = process.env.RENDER_EXTERNAL_URL ? process.env.RENDER_EXTERNAL_URL.replace(/\/+$/, '') : ''

    if (
        origin === requestOrigin ||
        (renderOrigin && origin === renderOrigin) ||
        allowedOrigins.includes(origin) ||
        (env.NODE_ENV === 'development' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
    ) {
        return callback(null, { origin: true, credentials: true })
    }
    const corsError = new Error('Blocked by CORS')
    corsError.statusCode = 403
    corsError.code = 'CORS_BLOCKED'
    return callback(corsError)
}))

// Capture rawBody buffer for cryptographic Razorpay webhook signature checks
// Skip the global 100kb parser on admin image upload so it can enforce its own 6mb limit safely.
const defaultJsonParser = express.json({
    limit: '100kb',
    verify: (request, _response, buf) => {
        request.rawBody = buf
    },
})
app.use((request, response, next) => {
    if (process.env.MOTODC_PAUSE === 'yes' && request.path !== '/health' &&
        !['GET','HEAD','OPTIONS'].includes(request.method)) {
        return response.set('Retry-After','120').status(503).json({success:false,message:'Database maintenance. Please try again shortly.'})
    }
    next()
})
app.use((request, response, next) => {
    if (request.path === '/api/v1/admin/upload' || request.path === '/api/admin/upload') {
        return next()
    }
    return defaultJsonParser(request, response, next)
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadsDir = path.resolve(__dirname, '../../uploads')
fs.mkdirSync(path.join(uploadsDir, 'products'), { recursive: true })
fs.mkdirSync(path.join(uploadsDir, 'banners'), { recursive: true })
app.use('/uploads', express.static(uploadsDir))
app.get('/uploads/:folder/:filename', async (request, response, next) => {
    if (!/^\/uploads\/(banners|products)\/(banner|prod)-\d+-[a-f0-9]{12}\.(png|jpg|webp)$/.test(request.path)) return next()
    try {
        const prisma = await getPrisma()
        if (!prisma) return next()
        const image = await prisma.storeImage.findUnique({ where: { url: request.path } })
        if (!image) return next()
        response.setHeader('Cache-Control', 'public, max-age=86400, immutable')
        response.type(image.contentType).send(Buffer.from(image.data))
    } catch (error) { next(error) }
})

// Prevent search indexing of admin endpoints
app.use(['/api/admin', '/api/v1/admin'], (_request, response, next) => {
    response.setHeader('X-Robots-Tag', 'noindex, nofollow')
    next()
})

// ─── Rate limiters (skipped during unit tests) ────────────────────────────────

if (!isTestEnvironment) {
    function makeLimiter(options) {
        return rateLimit({
            standardHeaders: 'draft-7',
            legacyHeaders: false,
            message: {
                success: false,
                error: {
                    code: 'RATE_LIMITED',
                    message: 'Too many requests. Please wait a few minutes and try again.',
                },
            },
            ...options,
        })
    }

    const otpLimiter = makeLimiter({ windowMs: 10 * 60 * 1000, limit: 8 })
    const authLimiter = makeLimiter({ windowMs: 5 * 60 * 1000, limit: 15 })
    const adminLoginLimiter = makeLimiter({ windowMs: 15 * 60 * 1000, limit: 5 })
    const adminOtpLimiter = makeLimiter({ windowMs: 5 * 60 * 1000, limit: 10 })
    const adminResendLimiter = makeLimiter({ windowMs: 10 * 60 * 1000, limit: 3 })
    const checkoutLimiter = makeLimiter({ windowMs: 60 * 1000, limit: 30 })
    const readLimiter = makeLimiter({ windowMs: 60 * 1000, limit: 1000 })
    const defaultLimiter = makeLimiter({
        windowMs: 60 * 1000,
        limit: 600,
        skip: (request) =>
            request.method === 'GET' &&
            ['/v1/products', '/v1/bikes', '/v1/categories', '/v1/hero-banners', '/v1/payments/config', '/v1/auth/otp/capabilities'].some(
                (prefix) => request.path.startsWith(prefix)
            ),
    })

    for (const prefix of ['/api/v1/auth', '/api/auth']) {
        app.use([`${prefix}/otp/request`, `${prefix}/email-otp/request`, `${prefix}/forgot-password`], otpLimiter)
        app.use([`${prefix}/otp/verify`, `${prefix}/email-otp/verify`, `${prefix}/reset-password`, `${prefix}/login`, `${prefix}/register`], authLimiter)
        app.use(`${prefix}/admin/login`, adminLoginLimiter)
        app.use(`${prefix}/admin/verify`, adminOtpLimiter)
    }
    app.use('/api/v1/orders', checkoutLimiter)
    app.use('/api/v1/products', readLimiter)
    app.use('/api/v1/bikes', readLimiter)
    app.use('/api/v1/categories', readLimiter)

    app.use('/api/admin/auth/login', adminLoginLimiter)
    app.use('/api/admin/auth/verify-otp', adminOtpLimiter)
    app.use('/api/admin/auth/resend-otp', adminResendLimiter)
    app.use('/api/v1/admin/auth/login', adminLoginLimiter)
    app.use('/api/v1/admin/auth/verify-otp', adminOtpLimiter)
    app.use('/api/v1/admin/auth/resend-otp', adminResendLimiter)

    app.use('/api', defaultLimiter)
}

// ─── Health check ─────────────────────────────────────────────────────────────

// Avoid a SELECT round trip on every page load. The full probe remains at /health.
app.get('/api/v1/ready', async (_request, response) => {
    response.set('Cache-Control', 'no-store')
    try {
        const db = await getPrisma()
        const ready = !env.USE_DATABASE || Boolean(db)
        response.status(ready ? 200 : 503).json({ ready })
    } catch {
        response.status(503).json({ ready: false })
    }
})

app.get('/health', async (_request, response) => {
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
            checkout: 'cod-review',
            uptime: Math.floor(process.uptime()),
            db: { status: dbStatus, latencyMs: dbLatencyMs, engine: dbStatus==='connected' ? (mysqlActive?'mysql':'postgresql') : null, maintenance: process.env.MOTODC_PAUSE === 'yes' },
            timestamp: new Date().toISOString(),
        },
    })
})

// ─── API routes ───────────────────────────────────────────────────────────────

// Public Storefront APIs
app.use('/api/v1/products', productsRoutes)
app.use('/api/v1/bikes', bikeRoutes)
app.use('/api/v1/categories', categoryRoutes)
app.use('/api/v1/hero-banners', heroBannerRoutes)
app.use('/api/v1/fitment', bikeRoutes)
app.use('/api/v1/payments', paymentRoutes)
app.use('/api/v1/auth', authRoutes)

// Protected Customer APIs
app.use('/api/v1/cart', requireCustomer, cartRoutes)
app.use('/api/v1/wishlist', requireCustomer, wishlistRoutes)
app.use('/api/v1/orders', requireCustomer, ordersRoutes)
app.use('/api/v1/profile', requireCustomer, profileRoutes)
app.use('/api/v1/addresses', requireCustomer, addressesRoutes)
app.use('/api/v1/reviews', requireCustomer, reviewsRoutes)

// Admin Authentication & Admin Portal APIs
app.use('/api/v1/admin/auth', adminAuthRoutes)
app.use('/api/admin/auth', adminAuthRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/admin', adminRoutes)

// Legacy aliases
app.use('/api/products', productsRoutes)
app.use('/api/bikes', bikeRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/hero-banners', heroBannerRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/auth', authRoutes)

// ─── Combined Frontend SPA Serving & Error Handling ──────────────────────────

const storefrontDir = fileURLToPath(new URL('../../dist/', import.meta.url))
const storefrontIndex = path.join(storefrontDir, 'index.html')

if (!isTestEnvironment) {
    const serveHashedAssets = express.static(path.join(storefrontDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: true,
    })
    const serveStorefrontStatic = express.static(storefrontDir, {
        index: false,
        redirect: false,
        maxAge: '1h',
        fallthrough: true,
    })
    const isBackendPath = (request) =>
        ['api', 'health', 'uploads'].includes(request.path.split('/')[1]?.toLowerCase())

    app.use('/assets', serveHashedAssets)
    app.use((request, response, next) => {
        if (isBackendPath(request)) return next()
        return serveStorefrontStatic(request, response, next)
    })
    app.get('*', (request, response, next) => {
        if (isBackendPath(request) || path.extname(request.path) || !request.accepts('html')) {
            return next()
        }
        if (!fs.existsSync(storefrontIndex)) return next()
        response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        return response.sendFile(storefrontIndex)
    })
}

app.use(notFound)
app.use(errorHandler)
