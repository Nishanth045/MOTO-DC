import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Package,
  Layers,
  Users,
  ShoppingCart,
  Boxes,
  Bike,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ShieldCheck,
  Search,
  Bell,
  Radio,
} from 'lucide-react'
import { subscribeLiveUsers } from '../../services/socket.js'
import { adminLogout, clearAdminSession } from '../../lib/adminApi.js'
import './admin-dashboard.css'

export default function AdminLayout({ children, title = 'Dashboard' }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [liveCount, setLiveCount] = useState(1)
  const [searchVal, setSearchVal] = useState('')

  let adminAccount = {}
  try {
    adminAccount = JSON.parse(localStorage.getItem('moto-dc-account') || '{}') || {}
  } catch {
    adminAccount = {}
  }

  useEffect(() => {
    const unsubscribe = subscribeLiveUsers((data) => {
      if (data && typeof data.count === 'number') {
        setLiveCount(data.count)
      }
    })
    return () => unsubscribe()
  }, [])

  async function handleLogout() {
    try {
      await adminLogout()
    } catch {
      // ignore network errors on logout
    } finally {
      clearAdminSession()
      sessionStorage.clear()
      navigate('/admin/login', { replace: true })
    }
  }

  const navItems = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard size={18} /> },
    { label: 'Products', path: '/admin/products', icon: <Package size={18} /> },
    { label: 'Orders', path: '/admin/orders', icon: <ShoppingCart size={18} /> },
    { label: 'Customers', path: '/admin/customers', icon: <Users size={18} /> },
    { label: 'Inventory', path: '/admin/inventory', icon: <Boxes size={18} /> },
    { label: 'Categories', path: '/admin/categories', icon: <Layers size={18} /> },
    { label: 'Bike Fitment', path: '/admin/fitment', icon: <Bike size={18} /> },
    { label: 'Reports', path: '/admin/reports', icon: <BarChart3 size={18} /> },
    { label: 'Settings', path: '/admin/settings', icon: <Settings size={18} /> },
  ]

  return (
    <div className="admin-layout-root">
      {/* ── LEFT SIDEBAR ── */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          <div className="admin-brand-logo">
            MOTO <span>DC</span>
          </div>
          <span className="admin-brand-badge">Admin System</span>
        </div>

        <nav className="admin-sidebar-nav" aria-label="Admin Navigation">
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.path ||
              (item.path !== '/admin/dashboard' &&
                item.path !== '/admin' &&
                location.pathname.startsWith(item.path))
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge}
              </Link>
            )
          })}
        </nav>

        {/* ── Bottom: Admin Profile & Logout ── */}
        <div className="admin-sidebar-footer">
          <div className="admin-profile-pill">
            <div className="admin-avatar">
              {((adminAccount?.username || adminAccount?.name || adminAccount?.email || 'A')[0] || 'A').toUpperCase()}
            </div>
            <div className="admin-profile-info">
              <span className="admin-profile-name">
                {adminAccount?.name || adminAccount?.username || adminAccount?.email?.split('@')[0] || 'Administrator'}
              </span>
              <span className="admin-profile-role">{adminAccount?.role || 'ADMIN'}</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogout}
            title="Sign out of Admin Portal"
            id="admin-sidebar-logout-btn"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT AREA ── */}
      <div className="admin-main-wrapper">
        {/* ── TOP BAR ── */}
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              style={{ display: 'inline-flex', padding: '0.4rem', border: 'none' }}
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle Navigation Menu"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1 className="admin-topbar-title">{title}</h1>
          </div>

          {/* Quick Search */}
          <div style={{ flex: 1, maxWidth: 360, margin: '0 1rem', display: 'none' }} className="admin-topbar-search">
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} style={{ position: 'absolute', left: 10, color: 'var(--admin-text-dim)' }} />
              <input
                type="text"
                placeholder="Search catalog, orders, customers..."
                value={searchVal}
                onChange={(e) => setSearchVal(e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--admin-border-subtle)',
                  borderRadius: 6,
                  padding: '6px 12px 6px 32px',
                  color: '#fff',
                  fontSize: '0.8rem',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          <div className="admin-topbar-actions">
            {/* Live Indicator */}
            <Link
              to="/admin/live-users"
              title="Live Active Sessions"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: 'rgba(255,255,255,0.04)',
                padding: '0.4rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.75rem',
                color: 'var(--admin-text-muted)',
                textDecoration: 'none',
              }}
            >
              <Radio size={14} color="#00e676" />
              <span>{liveCount} Live</span>
            </Link>

            {/* Link to Storefront */}
            <Link
              to="/"
              className="admin-btn admin-btn-secondary"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <ExternalLink size={14} /> Storefront
            </Link>

            {/* Security Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(197, 160, 89, 0.1)', border: '1px solid rgba(197, 160, 89, 0.25)', padding: '0.4rem 0.8rem', borderRadius: '6px', fontSize: '0.75rem' }}>
              <ShieldCheck size={14} color="var(--admin-gold)" />
              <span style={{ color: 'var(--admin-gold)', fontWeight: 600 }}>Secured Admin</span>
            </div>
          </div>
        </header>

        <main className="admin-content-body">{children}</main>
      </div>
    </div>
  )
}
