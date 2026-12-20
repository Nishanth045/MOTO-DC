import dotenv from 'dotenv'
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const isTestProcess =
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.env.npm_lifecycle_event === 'test'

const environmentSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().optional(),
    USE_DATABASE: z
        .union([z.boolean(), z.string()])
        .transform((val) => (typeof val === 'boolean' ? val : String(val).trim().toLowerCase() === 'true'))
        .default(false),

    // ── Admin credentials (never expose or commit) ──────────────────────────
    ADMIN_EMAIL: z.string().email().optional(),
    ADMIN_PASSWORD: z.string().min(8).optional(),
    ADMIN_PASSWORD_HASH: z.string().min(32).optional(),

    // ── JWT secrets ───────────────────────────────────────────────────────────
    JWT_ACCESS_SECRET: z.string().min(32).optional(),
    JWT_REFRESH_SECRET: z.string().min(32).optional(),

    // ── OTP configuration ─────────────────────────────────────────────────────
    OTP_EXPIRE_MINUTES: z.coerce.number().int().positive().default(5),

    // ── SMTP email (for OTP delivery & recovery) ─────────────────────────────
    BREVO_API_KEY: z.string().trim().optional(),
    BREVO_SENDER_EMAIL: z.string().trim().optional(),
    EMAIL_FROM_NAME: z.string().trim().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional(),

    // ── Razorpay ──────────────────────────────────────────────────────────────
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    ALLOW_SIMULATED_PAYMENTS: z
        .union([z.boolean(), z.string()])
        .transform((val) => (typeof val === 'boolean' ? val : String(val).trim().toLowerCase() === 'true'))
        .default(false),
})

const rawEnv = { ...process.env }

// Normalize legacy key names cleanly if older names appear in host env
if (!rawEnv.CLIENT_ORIGIN && rawEnv.CLIENT_URL) rawEnv.CLIENT_ORIGIN = rawEnv.CLIENT_URL
if (!rawEnv.JWT_ACCESS_SECRET && rawEnv.JWT_SECRET) rawEnv.JWT_ACCESS_SECRET = rawEnv.JWT_SECRET
if (!rawEnv.OTP_EXPIRE_MINUTES && rawEnv.OTP_EXPIRY_MINUTES) rawEnv.OTP_EXPIRE_MINUTES = rawEnv.OTP_EXPIRY_MINUTES

if (!rawEnv.BREVO_SENDER_EMAIL) rawEnv.BREVO_SENDER_EMAIL = rawEnv.EMAIL_FROM || rawEnv.EMAIL_FROM_ADDRESS || rawEnv.BREVO_FROM_EMAIL
const parsed = environmentSchema.parse(rawEnv)

if (isTestProcess) {
    parsed.NODE_ENV = 'test'
    parsed.JWT_ACCESS_SECRET ||= `test-access-secret-${crypto.randomBytes(16).toString('hex')}`
    parsed.JWT_REFRESH_SECRET ||= `test-refresh-secret-${crypto.randomBytes(16).toString('hex')}`
    parsed.ADMIN_EMAIL ||= 'admin@motodc.test'
    parsed.ADMIN_PASSWORD ||= 'TestAdmin#2026Pass'
} else if (parsed.NODE_ENV === 'production') {
    const missing = []
    if (!parsed.DATABASE_URL) missing.push('DATABASE_URL')
    if (!parsed.USE_DATABASE) missing.push('USE_DATABASE=true')
    if (!parsed.JWT_ACCESS_SECRET) missing.push('JWT_ACCESS_SECRET')
    if (!parsed.JWT_REFRESH_SECRET) missing.push('JWT_REFRESH_SECRET')
    if (!parsed.ADMIN_EMAIL) missing.push('ADMIN_EMAIL')
    if (!parsed.ADMIN_PASSWORD_HASH) missing.push('ADMIN_PASSWORD_HASH')
    if (missing.length > 0) {
        throw new Error(`[config] Missing required production environment variables: ${missing.join(', ')}`)
    }
    if (parsed.JWT_ACCESS_SECRET === parsed.JWT_REFRESH_SECRET) {
        throw new Error('[config] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production')
    }
    if (parsed.ALLOW_SIMULATED_PAYMENTS) {
        throw new Error('[config] ALLOW_SIMULATED_PAYMENTS must be false in production')
    }
} else {
    // Development safety: never silently fall back to exposed repo defaults for JWTs or admin credentials
    if (!parsed.JWT_ACCESS_SECRET) {
        parsed.JWT_ACCESS_SECRET = crypto.randomBytes(32).toString('hex')
        console.warn('[config] JWT_ACCESS_SECRET not set; generated an ephemeral development secret.')
    }
    if (!parsed.JWT_REFRESH_SECRET) {
        parsed.JWT_REFRESH_SECRET = crypto.randomBytes(32).toString('hex')
        console.warn('[config] JWT_REFRESH_SECRET not set; generated an ephemeral development secret.')
    }
}

export const env = parsed
export const isTestEnvironment = isTestProcess
