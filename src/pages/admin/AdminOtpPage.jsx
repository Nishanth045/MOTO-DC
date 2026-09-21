import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Clock, AlertCircle, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react'
import { adminVerifyOtp, adminResendOtp, saveAdminSession } from '../../lib/adminApi.js'
import './admin-auth.css'

const OTP_LENGTH = 6
const EXPIRY_SECONDS = 5 * 60   // 5 minutes
const RESEND_COOLDOWN = 60       // 60 seconds
const MAX_ATTEMPTS = 5

export default function AdminOtpPage() {
  const navigate = useNavigate()

  // Get admin email from step-1 (stored temporarily in sessionStorage)
  const adminEmail = sessionStorage.getItem('moto-dc-admin-pending-email') || ''

  // Redirect back if no email (direct URL access)
  useEffect(() => {
    if (!adminEmail) navigate('/admin/login', { replace: true })
  }, [adminEmail, navigate])

  // OTP digit state (array of 6 strings)
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''))
  const inputRefs = useRef([])

  // Countdown timer
  const [secondsLeft, setSecondsLeft] = useState(EXPIRY_SECONDS)
  useEffect(() => {
    if (secondsLeft <= 0) return
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [secondsLeft])

  // Resend cooldown
  const [resendCooldown, setResendCooldown] = useState(0)
  useEffect(() => {
    if (resendCooldown <= 0) return
    const id = setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [resendCooldown])

  // Attempts tracking
  const [attempts, setAttempts] = useState(0)

  const [loading, setLoading] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const otp = digits.join('')
  const isOtpComplete = otp.length === OTP_LENGTH && digits.every((d) => /^\d$/.test(d))
  const isExpired = secondsLeft <= 0
  const isBlocked = attempts >= MAX_ATTEMPTS

  // ── Digit input handlers ──────────────────────────────────────────────────

  const handleDigitChange = (idx, value) => {
    // Allow only digits
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = digit
    setDigits(next)
    setError('')

    if (digit && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus()
    }
  }

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits]; next[idx] = ''; setDigits(next)
      } else if (idx > 0) {
        inputRefs.current[idx - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus()
    } else if (e.key === 'ArrowRight' && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus()
    }
  }

  // Handle paste into any OTP box
  const handleDigitPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
    if (!pasted) return
    const next = Array(OTP_LENGTH).fill('')
    pasted.split('').forEach((ch, i) => { next[i] = ch })
    setDigits(next)
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus()
  }

  // ── Submit OTP ────────────────────────────────────────────────────────────

  const handleSubmit = useCallback(async (e) => {
    e?.preventDefault()
    if (!isOtpComplete || loading || isExpired || isBlocked) return

    setLoading(true)
    setError('')
    try {
      const result = await adminVerifyOtp(adminEmail, otp)
      const data = result?.data
      if (!data?.accessToken) throw new Error('Authentication failed. Please try again.')

      // Save JWT + user to localStorage
      saveAdminSession(data)

      // Clear pending email from sessionStorage
      sessionStorage.removeItem('moto-dc-admin-pending-email')

      setSuccess('Authentication successful! Redirecting to dashboard…')
      setTimeout(() => navigate('/admin/dashboard', { replace: true }), 800)
    } catch (err) {
      setAttempts((a) => a + 1)
      setError(err.message || 'Invalid OTP. Please check your email and try again.')
      setDigits(Array(OTP_LENGTH).fill(''))
      inputRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }, [adminEmail, otp, isOtpComplete, loading, isExpired, isBlocked, navigate])

  // Auto-submit when all 6 digits entered
  useEffect(() => {
    if (isOtpComplete && !loading && !error) handleSubmit()
  }, [isOtpComplete]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Resend OTP ────────────────────────────────────────────────────────────

  const handleResend = async () => {
    if (resendCooldown > 0 || resendLoading) return
    setResendLoading(true)
    setError('')
    try {
      await adminResendOtp(adminEmail)
      setSecondsLeft(EXPIRY_SECONDS)
      setResendCooldown(RESEND_COOLDOWN)
      setDigits(Array(OTP_LENGTH).fill(''))
      setAttempts(0)
      inputRefs.current[0]?.focus()
    } catch (err) {
      setError(err.message || 'Could not resend OTP. Please try again.')
    } finally {
      setResendLoading(false)
    }
  }

  // ── Timer display ─────────────────────────────────────────────────────────

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const secs = String(secondsLeft % 60).padStart(2, '0')
  const isExpiring = secondsLeft <= 60 && secondsLeft > 0
  const maskedEmail = adminEmail.replace(/(.{2}).+(@.+)/, '$1***$2')

  return (
    <div className="admin-auth-root">
      <div className="admin-auth-orb-secondary" />

      <div className="admin-auth-card">
        {/* ── Header ── */}
        <div className="admin-auth-header">
          <div className="admin-auth-logo">MOTO <span>DC</span></div>
          <div className="admin-auth-badge">
            <ShieldCheck size={10} />
            2-Step Verification
          </div>
        </div>

        {/* ── Body ── */}
        <div className="admin-auth-body">
          {/* Step Indicator */}
          <div className="admin-auth-steps">
            <div className="admin-step is-done">
              <div className="admin-step-num">✓</div>
              <div className="admin-step-label">Credentials</div>
            </div>
            <div className="admin-step-line" />
            <div className="admin-step is-active">
              <div className="admin-step-num">2</div>
              <div className="admin-step-label">Verify OTP</div>
            </div>
            <div className="admin-step-line" />
            <div className="admin-step">
              <div className="admin-step-num">3</div>
              <div className="admin-step-label">Dashboard</div>
            </div>
          </div>

          <h2 className="admin-auth-title">Check Your Email</h2>
          <p className="admin-auth-subtitle">
            A 6-digit OTP has been sent to your admin email. Enter it below to access the dashboard.
          </p>

          {/* Messages */}
          {error && (
            <div className="admin-auth-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}
          {success && (
            <div className="admin-auth-success" role="status">
              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
              {success}
            </div>
          )}
          {isBlocked && (
            <div className="admin-auth-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              Too many failed attempts. Please go back and start over.
            </div>
          )}

          <form className="admin-auth-form" onSubmit={handleSubmit} noValidate>
            {/* OTP Digit Inputs */}
            <div className="admin-field">
              <label className="admin-field-label" style={{ textAlign: 'center' }}>
                One-Time Password
              </label>
              <div className="admin-otp-group">
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { inputRefs.current[idx] = el }}
                    type="text"
                    inputMode="numeric"
                    pattern="\d"
                    maxLength={1}
                    className={`admin-otp-digit${digit ? ' is-filled' : ''}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={handleDigitPaste}
                    autoFocus={idx === 0}
                    disabled={isExpired || isBlocked || loading || !!success}
                    aria-label={`OTP digit ${idx + 1}`}
                    id={`admin-otp-digit-${idx}`}
                  />
                ))}
              </div>
            </div>

            {/* Timer + Resend row */}
            <div className="admin-otp-info">
              <div className={`admin-otp-timer${isExpiring ? ' is-expiring' : ''}`}>
                <Clock size={12} />
                {isExpired ? 'Expired' : `${mins}:${secs}`}
              </div>
              <button
                type="button"
                className="admin-resend-btn"
                onClick={handleResend}
                disabled={resendCooldown > 0 || resendLoading || isBlocked}
              >
                {resendLoading
                  ? 'Sending…'
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend OTP'}
              </button>
            </div>

            <p className="admin-otp-email-hint">
              OTP sent to <strong>{maskedEmail}</strong>.<br />
              Check your inbox and spam folder.
            </p>

            {/* Attempts warning */}
            {attempts > 0 && attempts < MAX_ATTEMPTS && (
              <p className="admin-attempts-warning">
                {MAX_ATTEMPTS - attempts} attempt{MAX_ATTEMPTS - attempts !== 1 ? 's' : ''} remaining
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              id="admin-otp-submit"
              className="admin-auth-submit"
              disabled={!isOtpComplete || loading || isExpired || isBlocked || !!success}
            >
              {loading ? (
                <>
                  <span className="admin-spinner" />
                  Verifying…
                </>
              ) : (
                <>
                  Verify & Access Dashboard
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            className="admin-auth-back"
            onClick={() => {
              sessionStorage.removeItem('moto-dc-admin-pending-email')
              navigate('/admin/login')
            }}
          >
            ← Back to Login
          </button>
        </div>

        {/* ── Footer ── */}
        <div className="admin-auth-footer">
          <p>MOTO DC PITSHOP · Secured Admin Access · 2FA Required</p>
        </div>
      </div>
    </div>
  )
}
