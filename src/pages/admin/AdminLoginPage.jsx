import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react'
import { adminLogin, saveAdminSession } from '../../lib/adminApi.js'
import './admin-auth.css'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim()) { setError('Admin email is required.'); return }
    if (!password)      { setError('Password is required.'); return }

    setLoading(true)
    try {
      const result = await adminLogin(email.trim().toLowerCase(), password)
      // result.data.email — the validated admin email to carry to OTP page
      const adminEmail = result?.data?.email || email.trim().toLowerCase()

      // Store email temporarily for the OTP page (no sensitive data here)
      sessionStorage.setItem('moto-dc-admin-pending-email', adminEmail)

      navigate('/admin/verify-otp')
    } catch (err) {
      if (err.message === 'Failed to fetch' || err.name === 'TypeError' || err.message?.includes('NetworkError') || err.message?.includes('fetch')) {
        setError('Cannot reach Moto DC backend server. Please ensure the backend is running on port 5000 (run: npm run server).')
      } else {
        setError(err.message || 'Invalid admin credentials. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }, [email, password, navigate])

  return (
    <div className="admin-auth-root">
      <div className="admin-auth-orb-secondary" />

      <div className="admin-auth-card">
        {/* ── Header ── */}
        <div className="admin-auth-header">
          <div className="admin-auth-logo">MOTO <span>DC</span></div>
          <div className="admin-auth-badge">
            <ShieldCheck size={10} />
            Admin Portal
          </div>
        </div>

        {/* ── Body ── */}
        <div className="admin-auth-body">
          {/* Step Indicator */}
          <div className="admin-auth-steps">
            <div className="admin-step is-active">
              <div className="admin-step-num">1</div>
              <div className="admin-step-label">Credentials</div>
            </div>
            <div className="admin-step-line" />
            <div className="admin-step">
              <div className="admin-step-num">2</div>
              <div className="admin-step-label">Verify OTP</div>
            </div>
            <div className="admin-step-line" />
            <div className="admin-step">
              <div className="admin-step-num">3</div>
              <div className="admin-step-label">Dashboard</div>
            </div>
          </div>

          <h2 className="admin-auth-title">Admin Sign In</h2>
          <p className="admin-auth-subtitle">
            Enter your admin email and password. An OTP will be sent to your registered email.
          </p>

          {/* Error */}
          {error && (
            <div className="admin-auth-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}

          <form className="admin-auth-form" onSubmit={handleSubmit} noValidate>
            {/* Email */}
            <div className="admin-field">
              <label className="admin-field-label" htmlFor="admin-email">
                Admin Email
              </label>
              <div className="admin-field-wrap">
                <input
                  id="admin-email"
                  type="email"
                  className="admin-field-input"
                  placeholder="admin@motodc.co"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError('') }}
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="admin-field">
              <label className="admin-field-label" htmlFor="admin-password">
                Password
              </label>
              <div className="admin-field-wrap">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="admin-field-input has-icon-right"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError('') }}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="admin-field-icon-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px', marginBottom: '14px' }}>
              <button
                type="button"
                onClick={() => alert('For security protocol adherence, admin credentials can only be reset by the Super Administrator or via direct server console verification. Please contact security@motodc.co.')}
                style={{ background: 'none', border: 'none', color: 'var(--admin-gold)', fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Forgot password?
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              id="admin-login-submit"
              className="admin-auth-submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="admin-spinner" />
                  Verifying…
                </>
              ) : (
                <>
                  Send OTP
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            className="admin-auth-back"
            onClick={() => navigate('/')}
          >
            ← Return to Storefront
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
