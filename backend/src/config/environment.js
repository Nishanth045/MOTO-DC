import 'dotenv/config'
import { z } from 'zod'

const environmentSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().optional(),
    USE_DATABASE: z.coerce.boolean().default(false),

    // ── Admin credentials (never expose to frontend) ──────────────────────────
    ADMIN_EMAIL: z.string().email().default('admin@motodc.co'),
    ADMIN_PASSWORD: z.string().min(8).default('Admin@MotoDC2026!'),

    // ── JWT secrets ───────────────────────────────────────────────────────────
    JWT_ACCESS_SECRET: z.string().min(32).default('moto-dc-development-access-secret-32'),
    JWT_REFRESH_SECRET: z.string().min(32).default('moto-dc-development-refresh-secret-32'),

    // ── OTP configuration ─────────────────────────────────────────────────────
    OTP_EXPIRE_MINUTES: z.coerce.number().int().positive().default(5),

    // ── SMTP email (for admin OTP delivery) ───────────────────────────────────
    // Leave blank in development — OTP will be logged to server console instead.
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional(), // e.g. '"Moto DC Pitshop" <noreply@motodc.co>'
})

export const env = environmentSchema.parse(process.env)

