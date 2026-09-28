import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Package,
  Layers,
  Users,
  ShoppingCart,
  Radio,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react'
import { subscribeLiveUsers } from '../../services/socket.js'
import { adminLogout, clearAdminSession } from '../../lib/adminApi.js'
import './admin-dashboard.css'

export default function AdminLayout({ children, title = 'Dashboard' }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [liveCount, setLiveCount] = useState(1)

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
      navigate('/motodc-secure-admin/login', { replace: true })
    }
  }

  const navItems = [
    { label: 'Dashboard', path: '/motodc-secure-admin/dashboard', icon: <LayoutDashboard size={18} /> },
    { label: 'Products', path: '/motodc-secure-admin/products', icon: <Package size={18} /> },
    { label: 'Categories', path: '/motodc-secure-admin/categories', icon: <Layers size={18} /> },
    { label: 'Users', path: '/motodc-secure-admin/users', icon: <Users size={18} /> },
    { label: 'Orders', path: '/motodc-secure-admin/orders', icon: <ShoppingCart size={18} /> },
    {
      label: 'Live Users',
      path: '/motodc-secure-admin/live-users',
      icon: <Radio size={18} />,
      badge: (
        <span className="live-badge">
          <span className="pulse-dot" />
          {liveCount}
        </span>
      ),
    },
    { label: 'Analytics', path: '/motodc-secure-admin/analytics', icon: <BarChart3 size={18} /> },
    { label: 'Settings', path: '/motodc-secure-admin/settings', icon: <Settings size={18} /> },
  ]

  return (
    <div className="admin-layout-root">
      {/* ── Sidebar ── */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          <div className="admin-brand-logo">
            MOTO <span>DC</span>
          </div>
          <span className="admin-brand-badge">Pitshop HQ</span>
        </div>

        <nav className="admin-sidebar-nav">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/motodc-secure-admin/dashboard' && item.path !== '/motodc-secure-admin' && location.pathname.startsWith(item.path))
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

        <div className="admin-sidebar-footer">
          <div className="admin-profile-pill">
            <div className="admin-avatar">
              {((adminAccount?.username || adminAccount?.name || adminAccount?.email || 'A')[0] || 'A').toUpperCase()}
            </div>
            <div className="admin-profile-info">
              <span className="admin-profile-name">{adminAccount?.username || adminAccount?.name || adminAccount?.email || 'Admin'}</span>
              <span className="admin-profile-role">{adminAccount?.role || 'ADMIN'}</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogout}
            title="Sign out of Admin Portal"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* ── Main Content Area ── */}
      <div className="admin-main-wrapper">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              style={{ display: 'inline-flex', padding: '0.4rem', border: 'none' }}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1 className="admin-topbar-title">{title}</h1>
          </div>

          <div className="admin-topbar-actions">
            <Link
              to="/"
              className="admin-btn admin-btn-secondary"
              target="_blank"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Storefront
            </Link>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255,255,255,0.04)', padding: '0.4rem 0.8rem', borderRadius: '6px', fontSize: '0.75rem' }}>
              <ShieldCheck size={14} color="var(--admin-gold)" />
              <span style={{ color: 'var(--admin-text-muted)' }}>Secure Admin</span>
            </div>
          </div>
        </header>

        <main className="admin-content-body">{children}</main>
      </div>
    </div>
  )
}
