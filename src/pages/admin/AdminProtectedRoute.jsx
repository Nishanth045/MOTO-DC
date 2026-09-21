import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { adminGetMe, clearAdminSession, isAdminLoggedIn } from '../../lib/adminApi.js'

/**
 * AdminProtectedRoute — wraps any admin page that requires authentication.
 *
 * Behaviour:
 *  1. If no token or account.role !== 'ADMIN' in localStorage → redirect to /admin/login immediately.
 *  2. On mount, verify the JWT is still valid with GET /api/admin/auth/me.
 *  3. If the backend rejects the token → clear session + redirect to /admin/login.
 *  4. While verifying, render a loading screen (prevents flash of protected content).
 *  5. On success, render the child page.
 */
export default function AdminProtectedRoute({ children }) {
  const location = useLocation()
  const [status, setStatus] = useState('checking') // 'checking' | 'ok' | 'redirect'

  useEffect(() => {
    // Quick local check first — avoids network call if clearly not admin
    if (!isAdminLoggedIn()) {
      setStatus('redirect')
      return
    }

    // Verify JWT with backend
    adminGetMe()
      .then((result) => {
        if (result?.data?.role === 'ADMIN') {
          setStatus('ok')
        } else {
          clearAdminSession()
          setStatus('redirect')
        }
      })
      .catch(() => {
        clearAdminSession()
        setStatus('redirect')
      })
  }, [location.pathname])

  if (status === 'checking') {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#060608',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: 'Outfit, sans-serif',
      }}>
        {/* Spinner */}
        <div style={{
          width: '40px',
          height: '40px',
          border: '3px solid rgba(0,200,83,0.15)',
          borderTop: '3px solid #00c853',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <p style={{ color: '#555', fontSize: '0.85rem', letterSpacing: '2px', textTransform: 'uppercase' }}>
          Verifying Admin Session…
        </p>
      </div>
    )
  }

  if (status === 'redirect') {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return children
}
