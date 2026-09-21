/**
 * email.service.js — Transactional email delivery via Nodemailer SMTP.
 *
 * In development (SMTP not configured), OTPs are printed to the server
 * console instead of being emailed. The OTP is NEVER returned to the
 * frontend — not even in development.
 *
 * Required env vars (all optional in dev):
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */

import nodemailer from 'nodemailer'
import { env } from '../config/environment.js'

// ─── Transporter (lazy-initialised) ──────────────────────────────────────────

let _transporter = null

function getTransporter() {
    if (_transporter) return _transporter

    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
        // Dev mode — use nodemailer's built-in Ethereal preview if no SMTP configured
        return null
    }

    _transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465, // true for SSL, false for STARTTLS
        auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
        },
        tls: {
            rejectUnauthorized: env.NODE_ENV === 'production',
        },
    })

    return _transporter
}

// ─── Email templates ──────────────────────────────────────────────────────────

function buildAdminOtpHtml(otp, expiryMinutes) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Moto DC Admin Login OTP</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#111214;border-radius:16px;border:1px solid #222;overflow:hidden;">
          
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0a0a0a 0%,#1a1a1a 100%);padding:32px 40px;border-bottom:1px solid #222;text-align:center;">
              <div style="font-size:28px;font-weight:900;letter-spacing:4px;color:#ffffff;">
                MOTO <span style="color:#e53935;">DC</span>
              </div>
              <div style="font-size:11px;letter-spacing:6px;color:#666;margin-top:4px;text-transform:uppercase;">Pitshop Admin Portal</div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="color:#999;font-size:14px;margin:0 0 8px 0;text-transform:uppercase;letter-spacing:2px;">Security Verification</p>
              <h2 style="color:#fff;font-size:22px;margin:0 0 24px 0;font-weight:700;">Admin Login One-Time Password</h2>

              <p style="color:#aaa;font-size:15px;line-height:1.6;margin:0 0 32px 0;">
                A login attempt was made to the <strong style="color:#fff;">Moto DC Admin Dashboard</strong>. Use the code below to complete your authentication. This code is valid for <strong style="color:#f5c518;">${expiryMinutes} minutes</strong>.
              </p>

              <!-- OTP Box -->
              <div style="background:#0d0d0f;border:1px solid #00c853;border-radius:12px;padding:28px;text-align:center;margin-bottom:32px;">
                <p style="color:#666;font-size:12px;letter-spacing:3px;text-transform:uppercase;margin:0 0 12px 0;">Your OTP Code</p>
                <div style="font-size:48px;font-weight:900;letter-spacing:12px;color:#00c853;font-family:'Courier New',monospace;">${otp}</div>
                <p style="color:#555;font-size:12px;margin:12px 0 0 0;">Expires in ${expiryMinutes} minutes</p>
              </div>

              <!-- Warning -->
              <div style="background:#1a1200;border:1px solid #f5c518;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
                <p style="color:#f5c518;font-size:13px;margin:0;line-height:1.5;">
                  ⚠️ <strong>Security Notice:</strong> Never share this OTP with anyone. Moto DC staff will never ask for your OTP code. If you did not request this login, please secure your admin credentials immediately.
                </p>
              </div>

              <p style="color:#555;font-size:12px;margin:0;line-height:1.6;">
                This is an automated security message from Moto DC Pitshop. Do not reply to this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0d0d0f;padding:20px 40px;border-top:1px solid #1a1a1a;text-align:center;">
              <p style="color:#444;font-size:11px;margin:0;letter-spacing:1px;">
                © ${new Date().getFullYear()} MOTO DC PITSHOP • Coimbatore, India
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Send a Moto DC admin OTP email.
 * In dev without SMTP configured, logs OTP to console only.
 *
 * @param {string} toEmail   - Admin email address
 * @param {string} otp       - Plain-text 6-digit OTP (hashed before this call, safe to pass here)
 * @param {number} expiryMinutes
 */
export async function sendAdminOtpEmail(toEmail, otp, expiryMinutes = 5) {
    const transporter = getTransporter()

    if (!transporter) {
        // Development fallback — log to server console ONLY
        console.log('\n' + '═'.repeat(60))
        console.log('  MOTO DC ADMIN OTP (Development — no SMTP configured)')
        console.log('═'.repeat(60))
        console.log(`  To:     ${toEmail}`)
        console.log(`  OTP:    ${otp}`)
        console.log(`  Expiry: ${expiryMinutes} minutes`)
        console.log('═'.repeat(60) + '\n')
        return { messageId: 'dev-console', preview: null }
    }

    const info = await transporter.sendMail({
        from: env.SMTP_FROM || `"Moto DC Pitshop" <${env.SMTP_USER}>`,
        to: toEmail,
        subject: 'Moto DC Admin Login OTP',
        html: buildAdminOtpHtml(otp, expiryMinutes),
        text: `Your Moto DC Admin OTP is: ${otp}\nThis code expires in ${expiryMinutes} minutes.\nDo NOT share this code with anyone.`,
    })

    if (env.NODE_ENV !== 'production') {
        const preview = nodemailer.getTestMessageUrl(info)
        if (preview) {
            console.log(`[email] Preview URL: ${preview}`)
        }
    }

    return { messageId: info.messageId, preview: nodemailer.getTestMessageUrl(info) || null }
}
