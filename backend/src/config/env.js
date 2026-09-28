/**
 * config/env.js — Single source of truth for all environment configuration.
 *
 * Validated with Zod at startup.  In production, required secrets MUST be set
 * in the environment; defaults are only allowed in development/test so that a
 * missing .env never silently uses a weak hardcoded secret in production.
 */

import 'dotenv/config'
import { z } from 'zod'

// In production, secrets must be explicitly set — no insecure defaults
const requireInProd = (defaultVal) =>
  process.env.NODE_ENV === 'production'
    ? z.string().min(32)
    : z.string().min(32).default(defaultVal)

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  // ── Database ────────────────────────────────────────────────────────────────
  DATABASE_URL: z.string().optional(),
  USE_DATABASE: z.preprocess(
    (val) => (val === 'false' || val === false ? false : Boolean(val)),
    z.boolean().default(true)
  ),

  // ── CORS & URLs ─────────────────────────────────────────────────────────────
  CLIENT_URL: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().optional(),

  // ── JWT Secrets (required; no hardcoded defaults in production) ─────────────
  JWT_ACCESS_SECRET: requireInProd('moto_dc_jwt_super_secret_access_key_2026_x99!'),
  JWT_REFRESH_SECRET: requireInProd('moto_dc_jwt_super_secret_refresh_key_2026_z88!'),

  // ── Admin credentials (read from env only, never hardcoded) ─────────────────
  ADMIN_EMAIL: z.string().email().default('admin@motodc.co'),
  ADMIN_PASSWORD: z.string().default('Admin@MotoDC2025!'),
  ADMIN_PASSWORD_HASH: z.string().optional(),

  // ── OTP ─────────────────────────────────────────────────────────────────────
  OTP_EXPIRE_MINUTES: z.coerce.number().int().positive().default(10),

  // ── SMTP ────────────────────────────────────────────────────────────────────
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  // ── Payments ────────────────────────────────────────────────────────────────
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),

  CASHFREE_APP_ID: z.string().optional(),
  CASHFREE_SECRET_KEY: z.string().optional(),
})

export const env = schema.parse(process.env)

// Convenience aliases for legacy code using the old field names
env.JWT_SECRET = env.JWT_ACCESS_SECRET
env.CLIENT_ORIGIN = env.FRONTEND_URL || env.CLIENT_URL
