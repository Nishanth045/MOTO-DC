/**
 * email.service.js — Transactional email delivery via Brevo HTTPS or Nodemailer SMTP.
 *
 * Security guarantees:
 *   - OTP codes are NEVER returned in HTTP responses.
 *   - OTP codes are NEVER written to console/server logs.
 *   - In NODE_ENV === 'test' (isTestEnvironment), an in-memory capture outbox intercepts
 *     outbound messages so automated tests can read the emailed OTP and simulate failures.
 *   - Outside test mode, a missing/failing mail service raises OTP_DELIVERY_FAILED (HTTP 503)
 *     instead of pretending an OTP was sent.
 */

import nodemailer from 'nodemailer'
import { z } from 'zod'
import { env, isTestEnvironment } from '../config/environment.js'

let _transporter = null
let _transporterKey = ''
let _testSmtpTransport = null
let testBrevoFetch = null
const testOtpCapture = new Map()
const testMailOutbox = []
let _simulateDeliveryFailure = false

export function isSmtpConfigured() {
    return Boolean(
        String(env.SMTP_HOST || '').trim() &&
        String(env.SMTP_USER || '').trim() &&
        String(env.SMTP_PASS || '').trim()
    )
}

function brevoSender() {
    const from = (env.BREVO_SENDER_EMAIL || env.SMTP_FROM || '').trim()
    const email = from.match(/<([^<>]+)>$/)?.[1] || from
    return z.string().email().safeParse(email).success ? email : null
}

export function isEmailConfigured() {
    return env.BREVO_API_KEY ? Boolean(brevoSender()) : isSmtpConfigured()
}

export function setTestBrevoFetch(mock) {
    if (isTestEnvironment) testBrevoFetch = mock
}

// An ambiguous timeout may still have delivered the message. Never send it
// again through SMTP automatically, or log the provider response or payload.
async function deliverEmail(message) {
    if (!env.BREVO_API_KEY || (isTestEnvironment && !testBrevoFetch)) return sendViaSmtp(message)
    const sender = brevoSender()
    if (!sender) throw createDeliveryFailureError(message.unconfiguredMessage)
    try {
        const send = isTestEnvironment ? testBrevoFetch : fetch
        const response = await send('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(12000),
            headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                sender: { name: env.EMAIL_FROM_NAME || 'Moto DC Pitshop', email: sender },
                to: [{ email: message.to }],
                subject: message.subject,
                htmlContent: message.html,
                textContent: message.text,
            }),
        })
        if (!response.ok) throw createDeliveryFailureError(message.rejectedMessage)
        const { messageId } = await response.json()
        if (!messageId || typeof messageId !== 'string') throw createDeliveryFailureError(message.rejectedMessage)
        return { messageId, preview: null }
    } catch (error) {
        if (error?.code === 'OTP_DELIVERY_FAILED') throw error
        throw createDeliveryFailureError(message.failedMessage)
    }
}

export function setTestSmtpTransport(transport) {
    if (isTestEnvironment) {
        _testSmtpTransport = transport || null
    }
}

export function setTestOtpDeliveryFailure(shouldFail) {
    if (isTestEnvironment) {
        _simulateDeliveryFailure = Boolean(shouldFail)
    }
}

export function isTestOtpDeliveryFailing() {
    return isTestEnvironment && _simulateDeliveryFailure
}

export function getCapturedTestEmails() {
    if (!isTestEnvironment) return []
    return [...testMailOutbox]
}

export function clearCapturedTestEmails() {
    if (isTestEnvironment) {
        testMailOutbox.length = 0
        testOtpCapture.clear()
        _simulateDeliveryFailure = false
        _testSmtpTransport = null
        testBrevoFetch = null
    }
}

export function getCapturedTestOtp(identity) {
    if (!isTestEnvironment) return null
    return testOtpCapture.get(identity) || null
}

export function setCapturedTestOtp(identity, code, meta = {}) {
    if (!isTestEnvironment) return
    testOtpCapture.set(identity, code)
    testMailOutbox.push({
        captureKey: identity,
        to: meta.to || identity,
        channel: meta.channel || 'email',
        subject: meta.subject || 'Moto DC Verification Code',
        text: meta.text || '',
        html: meta.html || '',
        otp: code,
        purpose: meta.purpose || 'SIGN_IN',
        capturedAt: new Date().toISOString(),
    })
}

function getTransporter() {
    if (isTestEnvironment && _testSmtpTransport) {
        return _testSmtpTransport
    }

    if (!isSmtpConfigured()) {
        _transporter = null
        _transporterKey = ''
        return null
    }

    const host = String(env.SMTP_HOST).trim()
    const user = String(env.SMTP_USER).trim()
    const pass = String(env.SMTP_PASS)
    const configKey = `${host}:${env.SMTP_PORT}:${user}:${pass}`

    if (_transporter && _transporterKey === configKey) {
        return _transporter
    }

    _transporter = nodemailer.createTransport({
        host,
        port: env.SMTP_PORT,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        requireTLS: env.NODE_ENV === 'production',
        secure: Number(env.SMTP_PORT) === 465,
        auth: {
            user,
            pass,
        },
        tls: {
            rejectUnauthorized: env.NODE_ENV === 'production',
        },
    })
    _transporterKey = configKey

    return _transporter
}

async function sendViaSmtp({ to, subject, html, text, unconfiguredMessage, rejectedMessage, failedMessage, logLabel }) {
    const transporter = getTransporter()
    if (!transporter) {
        throw createDeliveryFailureError(unconfiguredMessage)
    }

    try {
        const info = await transporter.sendMail({
            from: env.SMTP_FROM || `"Moto DC Pitshop" <${env.SMTP_USER}>`,
            to,
            subject,
            html,
            text,
        })
        const accepted = Array.isArray(info?.accepted) ? info.accepted : []
        const rejected = Array.isArray(info?.rejected) ? info.rejected : []
        if (!info?.messageId || (rejected.length > 0 && accepted.length === 0)) {
            throw createDeliveryFailureError(rejectedMessage)
        }
        return { messageId: info.messageId, preview: nodemailer.getTestMessageUrl(info) || null }
    } catch (err) {
        if (err?.code === 'OTP_DELIVERY_FAILED') throw err
        console.error(`[email] ${logLabel} delivery failed:`, err?.code || 'SMTP_ERROR')
        throw createDeliveryFailureError(failedMessage)
    }
}

function createDeliveryFailureError(reason = 'Could not deliver verification email. Please try again later or sign in with password.') {
    const err = new Error(reason)
    err.statusCode = 503
    err.code = 'OTP_DELIVERY_FAILED'
    return err
}

function buildOtpHtml({ title, subtitle, otp, expiryMinutes, notice }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:36px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background:#142D4E;padding:28px 36px;text-align:center;">
              <div style="font-size:26px;font-weight:900;letter-spacing:3px;color:#FFFFFF;">
                MOTO <span style="color:#D62828;">DC</span>
              </div>
              <div style="font-size:11px;letter-spacing:4px;color:#CBD5E1;margin-top:4px;text-transform:uppercase;">${subtitle}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:36px;">
              <h2 style="color:#142D4E;font-size:20px;margin:0 0 16px 0;font-weight:700;">${title}</h2>
              <p style="color:#334155;font-size:15px;line-height:1.6;margin:0 0 28px 0;">
                Use the verification code below to complete your request. This code is valid for <strong>${expiryMinutes} minutes</strong>.
              </p>
              <div style="background:#F1F5F9;border:2px solid #142D4E;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
                <p style="color:#64748B;font-size:12px;letter-spacing:2px;text-transform:uppercase;margin:0 0 10px 0;">One-Time Code</p>
                <div style="font-size:40px;font-weight:900;letter-spacing:10px;color:#D62828;font-family:'Courier New',monospace;">${otp}</div>
                <p style="color:#64748B;font-size:12px;margin:10px 0 0 0;">Expires in ${expiryMinutes} minutes</p>
              </div>
              <p style="color:#64748B;font-size:13px;margin:0;line-height:1.5;">${notice}</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;padding:18px 36px;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="color:#64748B;font-size:11px;margin:0;">
                © ${new Date().getFullYear()} MOTO DC Pitshop • Coimbatore, India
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

export async function sendAdminOtpEmail(toEmail, otp, expiryMinutes = 5) {
    const subject = 'Moto DC Admin Login OTP'
    const html = buildOtpHtml({
        title: 'Admin Login One-Time Password',
        subtitle: 'Pitshop Admin Portal',
        otp,
        expiryMinutes,
        notice: 'Security Notice: Never share this code with anyone. If you did not request this login, rotate your admin password immediately.',
    })
    const text = `Your Moto DC Admin OTP is: ${otp}\nExpires in ${expiryMinutes} minutes. Do NOT share this code.`

    if (isTestEnvironment && !_testSmtpTransport && !testBrevoFetch) {
        if (_simulateDeliveryFailure) {
            throw createDeliveryFailureError('Simulated email delivery failure')
        }
        setCapturedTestOtp(`admin:${toEmail}`, otp, {
            to: toEmail,
            channel: 'email',
            subject,
            text,
            html,
            purpose: 'ADMIN_LOGIN',
        })
        return { messageId: 'test-captured', preview: null }
    }

    return deliverEmail({
        to: toEmail,
        subject,
        html,
        text,
        unconfiguredMessage:
            'Admin email delivery is unavailable. Please check the mail settings.',
        rejectedMessage: 'Mail service did not accept the admin verification email. Please try again.',
        failedMessage: 'Failed to send admin verification email. Please try again.',
        logLabel: 'Admin OTP email',
    })
}

export async function sendCustomerOtpEmail(toEmail, otp, expiryMinutes = 5, purpose = 'SIGN_IN') {
    const isSignup = purpose === 'SIGN_UP'
    const captureKey = isSignup ? `signup:${toEmail}` : purpose === 'PASSWORD_RESET' ? `reset:${toEmail}` : toEmail
    const isReset = purpose === 'PASSWORD_RESET'
    const subject = isReset ? 'Moto DC Password Reset Code' : 'Moto DC Verification Code'
    const title = isReset ? 'Reset Your Moto DC Password' : 'Email Verification Code'
    const html = buildOtpHtml({
        title,
        subtitle: 'Customer Account Security',
        otp,
        expiryMinutes,
        notice: isReset
            ? 'If you did not request a password reset, you can safely ignore this email.'
            : isSignup ? 'Enter this code to create your Moto DC account. Ignore this email if you did not sign up.'
                : 'Enter this verification code to sign in to your Moto DC account.',
    })
    const text = `${title}: ${otp}\nThis code expires in ${expiryMinutes} minutes.`

    if (isTestEnvironment && !_testSmtpTransport && !testBrevoFetch) {
        if (_simulateDeliveryFailure) {
            throw createDeliveryFailureError('Simulated email delivery failure')
        }
        setCapturedTestOtp(captureKey, otp, {
            to: toEmail,
            channel: 'email',
            subject,
            text,
            html,
            purpose,
        })
        return { messageId: 'test-captured', preview: null }
    }

    return deliverEmail({
        to: toEmail,
        subject,
        html,
        text,
        unconfiguredMessage:
            'Email delivery is unavailable. Please try again later or sign in with your password.',
        rejectedMessage: 'Mail service rejected the verification email. Please verify your email address and retry.',
        failedMessage: 'Could not deliver verification email right now. Please try again.',
        logLabel: 'Customer OTP email',
    })
}
