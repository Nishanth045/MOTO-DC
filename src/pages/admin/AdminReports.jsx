import { useState, useEffect, useCallback } from 'react'
import {
  TrendingUp,
  Download,
  Printer,
  DollarSign,
  ShoppingCart,
  Package,
  Boxes,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import AdminLayout from './AdminLayout'
import { analyticsApi, inventoryApi, settingsApi, unwrapApiData } from '../../services/api'

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`
}

export default function AdminReports() {
  const [activeTab, setActiveTab] = useState('sales')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [report, setReport] = useState(null)
  const [inventory, setInventory] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [analyticsRaw, reportRaw, invRaw, auditRaw] = await Promise.all([
        analyticsApi.getAnalytics(),
        analyticsApi.getReports(),
        inventoryApi.getStatus(),
        settingsApi.getAuditLogs().catch(() => ({ items: [] })),
      ])
      const analyticsRes = unwrapApiData(analyticsRaw)
      const reportRes = unwrapApiData(reportRaw)
      const invRes = unwrapApiData(invRaw)
      const auditRes = unwrapApiData(auditRaw)
      setAnalytics(analyticsRes || null)
      setReport(reportRes || null)
      setInventory(invRes || null)
      setAuditLogs(Array.isArray(auditRes?.items) ? auditRes.items : Array.isArray(auditRes) ? auditRes : [])
    } catch (err) {
      console.error('Failed to load reports', err)
      setError(err.message || 'Unable to load analytics and reports')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const dailyTrend = Array.isArray(analytics?.dailyTrend) ? analytics.dailyTrend : []
  const byStatus = analytics?.byStatus || {}
  const paymentBreakdown = Array.isArray(analytics?.paymentBreakdown) ? analytics.paymentBreakdown : []
  const categoryBreakdown = Array.isArray(report?.categoryBreakdown) ? report.categoryBreakdown : []
  const recentOrders = Array.isArray(report?.recentOrders) ? report.recentOrders : []
  const lowOrOutItems = (inventory?.items || []).filter(
    (p) => Number(p.stock || 0) <= Number(p.lowStockThreshold || 5)
  )

  function handleExportCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Total Sales (INR)', report?.salesVolume ?? analytics?.sales ?? 0],
      ['Total Orders', report?.totalOrders ?? analytics?.orders ?? 0],
      ['Active Orders', report?.activeOrdersCount ?? 0],
      ['Average Order Value (INR)', report?.averageOrderValue ?? 0],
      ['Total Products', report?.totalProducts ?? 0],
      ['Total Customers', report?.totalCustomers ?? 0],
      [],
      ['Order Number', 'Customer', 'Total (INR)', 'Status', 'Payment', 'Created At'],
      ...recentOrders.map((o) => [
        o.number,
        o.customerName,
        o.total,
        o.status,
        o.paymentStatus,
        new Date(o.createdAt).toISOString(),
      ]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `motodc-report-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AdminLayout title="Business Analytics & Reports">
      {error && (
        <div style={{ background: 'var(--admin-red-glow)', border: '1px solid var(--admin-red)', color: '#fff', padding: '0.85rem 1rem', borderRadius: 8, marginBottom: '1rem', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      {/* Header Action Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', gap: 6, background: 'rgba(255,255,255,0.04)', padding: 4, borderRadius: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'sales', label: 'Sales & Orders', icon: <TrendingUp size={14} /> },
            { id: 'catalog', label: 'Catalog & Categories', icon: <Package size={14} /> },
            { id: 'inventory', label: 'Low Stock Alerts', icon: <Boxes size={14} /> },
            { id: 'audit', label: 'Admin Audit Trail', icon: <ShieldCheck size={14} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                border: 'none',
                background: activeTab === tab.id ? 'var(--admin-gold)' : 'transparent',
                color: activeTab === tab.id ? '#000' : 'var(--admin-text-muted)',
                fontWeight: 700,
                fontSize: '0.78rem',
                padding: '8px 14px',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={loadReports} style={{ fontSize: '0.8rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={handleExportCsv} style={{ fontSize: '0.8rem' }}>
            <Download size={14} /> Export CSV
          </button>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={() => window.print()} style={{ fontSize: '0.8rem' }}>
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      {loading ? (
        <div className="admin-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--admin-text-dim)' }}>
          Loading live database analytics…
        </div>
      ) : (
        <>
          {activeTab === 'sales' && (
            <>
              <div className="admin-grid-metrics" style={{ marginBottom: '1.5rem' }}>
                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Gross Sales Volume</span>
                    <div className="admin-metric-icon"><DollarSign size={18} color="var(--admin-gold)" /></div>
                  </div>
                  <div className="admin-metric-value" style={{ color: 'var(--admin-gold)' }}>
                    {formatCurrency(report?.salesVolume ?? analytics?.sales)}
                  </div>
                  <div className="admin-metric-trend">Confirmed & non-cancelled revenue</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Total Orders</span>
                    <div className="admin-metric-icon"><ShoppingCart size={18} color="var(--admin-blue)" /></div>
                  </div>
                  <div className="admin-metric-value">{report?.totalOrders ?? analytics?.orders ?? 0}</div>
                  <div className="admin-metric-trend">{report?.activeOrdersCount ?? 0} currently in fulfillment</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Average Order Value</span>
                    <div className="admin-metric-icon"><TrendingUp size={18} color="#00e676" /></div>
                  </div>
                  <div className="admin-metric-value">{formatCurrency(report?.averageOrderValue)}</div>
                  <div className="admin-metric-trend">Live DB average</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Registered Customers</span>
                    <div className="admin-metric-icon"><Package size={18} color="#a855f7" /></div>
                  </div>
                  <div className="admin-metric-value">{report?.totalCustomers ?? 0}</div>
                  <div className="admin-metric-trend">{report?.totalProducts ?? 0} total catalog SKUs</div>
                </div>
              </div>

              <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
                <div className="admin-card-header">
                  <div className="admin-card-title">
                    <TrendingUp size={18} color="var(--admin-gold)" />
                    Daily Order Revenue Trend
                  </div>
                </div>
                {dailyTrend.length === 0 ? (
                  <p style={{ color: 'var(--admin-text-dim)', padding: '1.5rem 0' }}>
                    No order revenue points recorded yet. Orders placed via checkout will plot automatically.
                  </p>
                ) : (
                  <div style={{ height: 280, width: '100%', marginTop: '1rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailyTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${v}`} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0e121b', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 8, fontSize: 12 }}
                          formatter={(val) => formatCurrency(val)}
                        />
                        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#c5a059" fill="rgba(197,160,89,0.22)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
                <div className="admin-card">
                  <div className="admin-card-header">
                    <div className="admin-card-title">Payment Gateway Breakdown</div>
                  </div>
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Provider</th>
                          <th>Status</th>
                          <th>Count</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentBreakdown.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.25rem' }}>
                              No payment records yet.
                            </td>
                          </tr>
                        ) : (
                          paymentBreakdown.map((p, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 700 }}>{p.provider}</td>
                              <td><span className="badge-status active">{p.status}</span></td>
                              <td>{p.count}</td>
                              <td style={{ fontWeight: 700, color: 'var(--admin-gold)' }}>{formatCurrency(p.amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="admin-card">
                  <div className="admin-card-header">
                    <div className="admin-card-title">Orders by Status</div>
                  </div>
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Status</th>
                          <th style={{ textAlign: 'right' }}>Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.keys(byStatus).length === 0 ? (
                          <tr>
                            <td colSpan={2} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.25rem' }}>
                              No orders recorded yet.
                            </td>
                          </tr>
                        ) : (
                          Object.entries(byStatus).map(([status, count]) => (
                            <tr key={status}>
                              <td style={{ fontWeight: 700 }}>{status}</td>
                              <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--admin-gold)' }}>{count}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'catalog' && (
            <div className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-title">
                  <Package size={18} color="var(--admin-gold)" />
                  Category Catalog Distribution ({categoryBreakdown.length})
                </div>
              </div>
              {categoryBreakdown.length === 0 ? (
                <p style={{ color: 'var(--admin-text-dim)', padding: '1.5rem' }}>No category data available.</p>
              ) : (
                <>
                  <div style={{ height: 260, width: '100%', marginTop: '1rem', marginBottom: '1.5rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#0e121b', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 8, fontSize: 12 }} />
                        <Bar dataKey="productCount" name="Products" fill="#c5a059" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Slug</th>
                          <th style={{ textAlign: 'right' }}>Products</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoryBreakdown.map((c) => (
                          <tr key={c.slug}>
                            <td style={{ fontWeight: 700 }}>{c.name}</td>
                            <td style={{ color: 'var(--admin-text-dim)' }}>{c.slug}</td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--admin-gold)' }}>{c.productCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-title">
                  <Boxes size={18} color="var(--admin-blue)" />
                  Low Stock & Out-of-Stock Items ({lowOrOutItems.length})
                </div>
              </div>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Brand</th>
                      <th>Current Stock</th>
                      <th>Threshold</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowOrOutItems.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.75rem' }}>
                          {(inventory?.items || []).length === 0
                            ? 'No products in catalog yet.'
                            : 'All catalog SKUs are above their low-stock thresholds.'}
                        </td>
                      </tr>
                    ) : (
                      lowOrOutItems.map((p) => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 700 }}>{p.name}</td>
                          <td>{p.brand}</td>
                          <td style={{ fontWeight: 800, color: Number(p.stock) <= 0 ? '#ff4444' : '#ffaa00' }}>{p.stock}</td>
                          <td>{p.lowStockThreshold || 5}</td>
                          <td>
                            <span className={`badge-status ${Number(p.stock) <= 0 ? 'cancelled' : 'pending'}`}>
                              {Number(p.stock) <= 0 ? 'OUT OF STOCK' : 'LOW STOCK'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-title">
                  <ShieldCheck size={18} color="var(--admin-gold)" />
                  Administrative Security & Audit Trail ({auditLogs.length})
                </div>
              </div>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.75rem' }}>
                          No administrative audit events logged yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                            {new Date(log.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td style={{ fontWeight: 600 }}>{log.actorEmail || 'System'}</td>
                          <td><span className="badge-status active">{log.action}</span></td>
                          <td style={{ fontSize: '0.78rem' }}>{log.entityType} {log.entityId ? `#${String(log.entityId).slice(0, 8)}` : ''}</td>
                          <td style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                            {log.metadata ? JSON.stringify(log.metadata) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  )
}
