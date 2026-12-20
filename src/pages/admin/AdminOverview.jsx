import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  Radio,
  Package,
  AlertTriangle,
  ShoppingCart,
  IndianRupee,
  Clock,
  TrendingUp,
  ArrowRight,
  Eye,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import AdminLayout from './AdminLayout.jsx'
import { analyticsApi, ordersApi } from '../../services/api.js'
import { subscribeLiveUsers } from '../../services/socket.js'

export default function AdminOverview() {
  const [metrics, setMetrics] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalProducts: 0,
    lowStockProducts: 0,
    todayOrders: 0,
    todayRevenue: 0,
    monthlyRevenue: 0,
    pendingOrders: 0,
  })
  const [chartData, setChartData] = useState([])
  const [recentOrders, setRecentOrders] = useState([])
  const [liveUsersList, setLiveUsersList] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        const [overviewRes, analyticsRes, ordersRes] = await Promise.allSettled([
          analyticsApi.getOverview(),
          analyticsApi.getAnalytics(),
          ordersApi.getAll({ limit: 5 }),
        ])

        if (overviewRes.status === 'fulfilled' && overviewRes.value?.data) {
          setMetrics((prev) => ({ ...prev, ...overviewRes.value.data }))
        }

        if (analyticsRes.status === 'fulfilled' && analyticsRes.value?.data?.dailyTrend) {
          setChartData(analyticsRes.value.data.dailyTrend)
        }

        if (ordersRes.status === 'fulfilled' && ordersRes.value?.data?.items) {
          setRecentOrders(ordersRes.value.data.items)
        }
      } catch (err) {
        console.error('Failed to load overview data', err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
    return () => {}
  }, [])

  function formatCurrency(val) {
    return `₹${Number(val || 0).toLocaleString('en-IN')}`
  }

  return (
    <AdminLayout title="Pitshop Executive Dashboard">
      {/* ── 8 KPI Cards Grid ── */}
      <div className="admin-grid-kpi">
        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Total Users</span>
            <Users size={16} color="var(--admin-navy)" />
          </div>
          <div className="admin-kpi-value">{metrics.totalUsers}</div>
          <div className="admin-kpi-subtitle">Registered riders &amp; team</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Active Users</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="pulse-dot" />
              <Radio size={16} color="var(--admin-green)" />
            </div>
          </div>
          <div className="admin-kpi-value" style={{ color: 'var(--admin-green)' }}>
            {metrics.activeUsers}
          </div>
          <div className="admin-kpi-subtitle">Active on site right now</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Total Products</span>
            <Package size={16} color="var(--admin-navy)" />
          </div>
          <div className="admin-kpi-value">{metrics.totalProducts}</div>
          <div className="admin-kpi-subtitle">Catalog spares &amp; gear</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Low Stock</span>
            <AlertTriangle size={16} color={metrics.lowStockProducts > 0 ? 'var(--admin-red)' : 'var(--admin-text-muted)'} />
          </div>
          <div className="admin-kpi-value" style={{ color: metrics.lowStockProducts > 0 ? 'var(--admin-red)' : 'var(--admin-navy)' }}>
            {metrics.lowStockProducts}
          </div>
          <div className="admin-kpi-subtitle">≤ 5 units remaining</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Today's Orders</span>
            <ShoppingCart size={16} color="var(--admin-navy)" />
          </div>
          <div className="admin-kpi-value">{metrics.todayOrders}</div>
          <div className="admin-kpi-subtitle">New orders placed today</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Today's Revenue</span>
            <IndianRupee size={16} color="var(--admin-green)" />
          </div>
          <div className="admin-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--admin-green)' }}>
            {formatCurrency(metrics.todayRevenue)}
          </div>
          <div className="admin-kpi-subtitle">Settled payments today</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Monthly Revenue</span>
            <TrendingUp size={16} color="var(--admin-red)" />
          </div>
          <div className="admin-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--admin-navy)' }}>
            {formatCurrency(metrics.monthlyRevenue)}
          </div>
          <div className="admin-kpi-subtitle">MTD performance</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Pending Orders</span>
            <Clock size={16} color={metrics.pendingOrders > 0 ? 'var(--admin-amber)' : 'var(--admin-text-muted)'} />
          </div>
          <div className="admin-kpi-value" style={{ color: metrics.pendingOrders > 0 ? 'var(--admin-amber)' : 'var(--admin-navy)' }}>
            {metrics.pendingOrders}
          </div>
          <div className="admin-kpi-subtitle">Awaiting dispatch</div>
        </div>
      </div>

      {/* ── Main Chart Section: Login Analytics ── */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <TrendingUp size={18} color="var(--admin-red)" />
            Login &amp; Traffic Analytics (Last 30 Days)
          </div>
          <Link to="/admin/reports" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.75rem', textDecoration: 'none' }}>
            Detailed Analytics <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ height: 280, minHeight: 280, width: '100%', marginTop: '1rem' }}>
          <ResponsiveContainer width="100%" height="100%" minHeight={260}>
            <LineChart data={chartData && chartData.length > 0 ? chartData : [{ date: new Date().toISOString().substring(0, 10), logins: 0, success: 0 }]} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickFormatter={(d) => (typeof d === 'string' && d.length >= 5 ? d.slice(5) : String(d || ''))} />
              <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: 8,
                  boxShadow: '0 10px 25px rgba(20, 45, 78, 0.12)',
                  color: '#142D4E',
                  fontSize: 12,
                }}
                labelStyle={{ color: '#142D4E', fontWeight: 700 }}
              />
              <Line
                type="monotone"
                dataKey="logins"
                name="Total Logins"
                stroke="#142D4E"
                strokeWidth={3}
                dot={{ r: 4, fill: '#142D4E' }}
                activeDot={{ r: 7, fill: '#142D4E' }}
              />
              <Line
                type="monotone"
                dataKey="success"
                name="Successful"
                stroke="#D62828"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#D62828' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── 2-Column Split: Recent Orders & Live Users ── */}
      <div className="admin-summary-scope">
        <div className="admin-overview-split-grid">
          {/* Recent Orders */}
          <div className="admin-card">
            <div className="admin-card-header">
              <div className="admin-card-title">
                <ShoppingCart size={18} color="var(--admin-navy)" />
                Recent Orders
              </div>
              <Link to="/admin/orders" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.75rem', textDecoration: 'none' }}>
                View All <ArrowRight size={14} />
              </Link>
            </div>

            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--admin-text-muted)' }}>
                        No recent orders found.
                      </td>
                    </tr>
                  ) : (
                    recentOrders.map((ord) => (
                      <tr key={ord.id || ord.number}>
                        <td className="admin-mono" style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{ord.number}</td>
                        <td>{ord.shippingName || ord.user?.name || ord.user?.email || 'Customer'}</td>
                        <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{formatCurrency(ord.total)}</td>
                        <td>
                          <span className={`badge-status ${(ord.status || 'PAYMENT_PENDING').toLowerCase()}`}>
                            {ord.status || 'PAYMENT_PENDING'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Users Presence */}
          <div className="admin-card">
            <div className="admin-card-header">
              <div className="admin-card-title">
                <span className="pulse-dot" />
                Active Users Online ({liveUsersList.length || metrics.activeUsers})
              </div>
              <Link to="/admin/live-users" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.75rem', textDecoration: 'none' }}>
                Full Radar <ArrowRight size={14} />
              </Link>
            </div>

            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Rider / User</th>
                    <th>Current Page</th>
                    <th>City</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {liveUsersList.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--admin-text-muted)' }}>
                        Scanning for active rider sessions…
                      </td>
                    </tr>
                  ) : (
                    liveUsersList.slice(0, 5).map((u, idx) => (
                      <tr key={u.session_id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--admin-navy)' }}>{u.username}</td>
                        <td>
                          <code className="admin-code-pill">
                            {u.current_page}
                          </code>
                        </td>
                        <td>{u.city || 'Chennai'}</td>
                        <td>{u.durationFormatted || '01:20'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
