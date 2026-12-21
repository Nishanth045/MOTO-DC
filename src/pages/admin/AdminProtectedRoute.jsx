import { useEffect, useState } from 'react'
import { Navigate, useLocation, Link, useNavigate } from 'react-router-dom'
import { ShieldAlert, ShieldX, ArrowLeft, LogOut, Lock } from 'lucide-react'
import { adminGetMe, clearAdminSession, getStoredAccount, getAdminToken } from '../../lib/adminApi.js'

/**
 * AdminProtectedRoute — wraps any admin page that requires authentication and authorization.
 *
 * Security Requirements:
 *  1. If unauthenticated (no token) → redirect to /admin/login immediately.
 *  2. If authenticated as normal customer (role === 'CUSTOMER' or 'USER', or backend returns 403) →
 *     Render 403 / Access Denied page. DO NOT simply redirect and pretend authorization succeeded.
 *  3. If authenticated as ADMIN or SUPER_ADMIN (verified server-side via GET /api/admin/auth/me) →
 *     Render the child admin page.
 *  4. If session expired / token invalid (401) → clear session and redirect to /admin/login.
 */
export default function AdminProtectedRoute({ children }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [status, setStatus] = useState('checking')
  const [retryCount, setRetryCount] = useState(0)
  const [deniedUser, setDeniedUser] = useState(null)

  useEffect(() => {
    let cancelled = false
    setStatus('checking')
    const token = getAdminToken()
    const stored = getStoredAccount()

    // 1. Unauthenticated check
    if (!token) {
      setStatus('redirect')
      return
    }

    // 2. Client-side role pre-check (fast-path for normal customers)
    if (stored?.role && stored.role !== 'ADMIN' && stored.role !== 'SUPER_ADMIN') {
      setDeniedUser(stored)
      setStatus('denied')
      return
    }

    // 3. Server-side verification (never trust client claims alone)
    adminGetMe()
      .then((result) => {
        if (cancelled) return
        const role = result?.data?.role
        if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
          setStatus('ok')
        } else {
          setDeniedUser(result?.data || stored || { role: 'CUSTOMER' })
          setStatus('denied')
        }
      })
      .catch((err) => {
        if (cancelled) return
        // If 403 Forbidden: user is authenticated but not authorized
        if (err.status === 403 || err.code === 'FORBIDDEN') {
          setDeniedUser(stored || { email: 'Customer Account', role: 'CUSTOMER' })
          setStatus('denied')
        } else if (err.status === 401) {
          // Token expired or invalid
          clearAdminSession()
          setStatus('redirect')
        } else {
          setStatus('unavailable')
        }
      })
    return () => { cancelled = true }
  }, [location.pathname, retryCount])

  if (status === 'unavailable') {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', background: '#f8fafc', color: '#1e293b' }}>
        <section role="alert" style={{ maxWidth: '440px', textAlign: 'center' }}>
          <h1>Store connection interrupted</h1>
          <p>The server is taking longer to respond. Your sign-in has been kept. Try again to open your dashboard.</p>
          <button type="button" className="btn btn-primary" onClick={() => setRetryCount((count) => count + 1)}>Try again</button>
          <p><Link to="/">Back to store</Link></p>
        </section>
      </main>
    )
  }

  if (status === 'checking') {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#07090e',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '16px',
          fontFamily: 'Outfit, sans-serif',
        }}
      >
        <div
          style={{
            width: '40px',
            height: '40px',
            border: '3px solid rgba(197, 160, 89, 0.15)',
            borderTop: '3px solid #c5a059',
            borderRadius: '50%',
            animation: 'spin 0.7s linear infinite',
          }}
        />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <p
          style={{
            color: '#888',
            fontSize: '0.85rem',
            letterSpacing: '2px',
            textTransform: 'uppercase',
          }}
        >
          Verifying Admin Authorization…
        </p>
      </div>
    )
  }

  // Case 1: Unauthenticated → Redirect to /admin/login
  if (status === 'redirect') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  // Case 2: Customer / Normal user → Return 403 Access Denied
  if (status === 'denied') {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#07090e',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'Outfit, sans-serif',
          color: '#e0e0e0',
        }}
      >
        <div
          style={{
            maxWidth: '520px',
            width: '100%',
            background: 'linear-gradient(180deg, #10141f 0%, #0c0f17 100%)',
            border: '1px solid rgba(255, 68, 68, 0.25)',
            borderRadius: '16px',
            padding: '36px',
            textAlign: 'center',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6), 0 0 40px rgba(255, 68, 68, 0.08)',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              margin: '0 auto 20px',
              borderRadius: '50%',
              background: 'rgba(255, 68, 68, 0.12)',
              border: '1px solid rgba(255, 68, 68, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ff4d4d',
            }}
          >
            <ShieldAlert size={34} />
          </div>

          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              letterSpacing: '3px',
              color: '#ff4d4d',
              textTransform: 'uppercase',
              marginBottom: '8px',
            }}
          >
            HTTP 403 · Access Denied
          </div>

          <h1
            style={{
              fontSize: '1.6rem',
              fontWeight: 800,
              color: '#ffffff',
              margin: '0 0 12px',
              letterSpacing: '-0.5px',
            }}
          >
            Administrative Privileges Required
          </h1>

          <p
            style={{
              fontSize: '0.9rem',
              color: '#9ba1b0',
              lineHeight: 1.6,
              marginBottom: '24px',
            }}
          >
            You are signed in with a customer account. Only verified store administrators and
            pitshop personnel are authorized to view or manage the Moto DC administration system.
          </p>

          {/* Account Details Box */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '0.8rem',
              marginBottom: '28px',
              textAlign: 'left',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ color: '#6e7687', fontSize: '0.72rem', textTransform: 'uppercase', fontWeight: 700 }}>
                Signed-in Account
              </div>
              <div style={{ color: '#fff', fontWeight: 600 }}>
                {deniedUser?.email || deniedUser?.username || 'Customer User'}
              </div>
            </div>
            <span
              style={{
                background: 'rgba(255, 68, 68, 0.15)',
                color: '#ff6b6b',
                padding: '4px 10px',
                borderRadius: '4px',
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '1px',
              }}
            >
              {deniedUser?.role || 'CUSTOMER'}
            </span>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: '#c5a059',
                color: '#000',
                padding: '11px 22px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.88rem',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <ArrowLeft size={16} /> Return to Storefront
            </Link>

            <button
              type="button"
              onClick={() => {
                clearAdminSession()
                navigate('/admin/login', { replace: true })
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#fff',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                padding: '11px 22px',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <Lock size={16} /> Sign in as Admin
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Case 3: Authorized ADMIN or SUPER_ADMIN
  return children
}
