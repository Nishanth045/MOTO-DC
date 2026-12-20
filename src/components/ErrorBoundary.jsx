import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo)
    this.setState({ errorInfo })
  }

  handleReset = () => {
    localStorage.removeItem('moto-dc-access-token')
    localStorage.removeItem('moto-dc-refresh-token')
    localStorage.removeItem('moto-dc-account')
    sessionStorage.clear()
    if (window.location.pathname.startsWith('/admin')) {
      window.location.href = '/admin/login'
    } else {
      window.location.href = '/'
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: '#07090e',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          fontFamily: "'Outfit', -apple-system, sans-serif",
        }}>
          <div style={{
            maxWidth: '560px',
            width: '100%',
            background: 'rgba(18, 24, 38, 0.95)',
            border: '1px solid rgba(229, 57, 53, 0.4)',
            borderRadius: '12px',
            padding: '2.5rem',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            textAlign: 'center',
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'rgba(229, 57, 53, 0.15)',
              border: '1px solid rgba(229, 57, 53, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.5rem',
              color: '#e53935',
              fontSize: '1.8rem',
            }}>
              ⚠
            </div>

            <h2 style={{ fontSize: '1.4rem', margin: '0 0 0.6rem', color: '#ffffff' }}>
              Admin Interface Recovery
            </h2>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
              A client-side render exception occurred. You can reset your session or return to the storefront.
            </p>

            {this.state.error && (
              <pre style={{
                textAlign: 'left',
                background: '#060608',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '6px',
                padding: '1rem',
                fontSize: '0.78rem',
                color: '#eab308',
                overflowX: 'auto',
                marginBottom: '1.5rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
              }}>
                {this.state.error.toString()}
              </pre>
            )}

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={this.handleReset}
                style={{
                  background: '#c5a059',
                  color: '#07090e',
                  border: 'none',
                  padding: '0.75rem 1.4rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                }}
              >
                Reset Session & Login
              </button>
              <button
                type="button"
                onClick={() => { window.location.href = '/' }}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  color: '#f8fafc',
                  border: '1px solid rgba(255,255,255,0.15)',
                  padding: '0.75rem 1.4rem',
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                }}
              >
                Back to Storefront
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
