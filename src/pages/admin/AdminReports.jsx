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
  const categoryBreakdown = (Array.isArray(report?.categoryBreakdown) ? report.categoryBreakdown : []).map((c, idx) => {
    const displayName = c.name || c.category || 'Uncategorized'
    const displaySlug = c.slug || displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${idx}`
    return { ...c, name: displayName, slug: displaySlug }
  })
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
      <div className="admin-summary-scope admin-reports-page">
      {error && (
        <div className="admin-alert-error">
          {error}
        </div>
      )}

      {/* Header Action Bar */}
      <div className="admin-reports-toolbar">
        <div className="admin-reports-tabs" role="tablist" aria-label="Report sections">
          {[
            { id: 'sales', label: 'Sales & Orders', icon: <TrendingUp size={14} /> },
            { id: 'catalog', label: 'Catalog & Categories', icon: <Package size={14} /> },
            { id: 'inventory', label: 'Low Stock Alerts', icon: <Boxes size={14} /> },
            { id: 'audit', label: 'Admin Audit Trail', icon: <ShieldCheck size={14} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`admin-reports-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="admin-reports-actions">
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
              <div className="admin-grid-metrics">
                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Gross Sales Volume</span>
                    <div className="admin-metric-icon admin-metric-icon--red"><DollarSign size={18} /></div>
                  </div>
                  <div className="admin-metric-value admin-metric-value--navy">
                    {formatCurrency(report?.salesVolume ?? analytics?.sales)}
                  </div>
                  <div className="admin-metric-trend">Confirmed &amp; non-cancelled revenue</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Total Orders</span>
                    <div className="admin-metric-icon admin-metric-icon--navy"><ShoppingCart size={18} /></div>
                  </div>
                  <div className="admin-metric-value">{report?.totalOrders ?? analytics?.orders ?? 0}</div>
                  <div className="admin-metric-trend">{report?.activeOrdersCount ?? 0} currently in fulfillment</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Average Order Value</span>
                    <div className="admin-metric-icon admin-metric-icon--green"><TrendingUp size={18} /></div>
                  </div>
                  <div className="admin-metric-value">{formatCurrency(report?.averageOrderValue)}</div>
                  <div className="admin-metric-trend">Live DB average</div>
                </div>

                <div className="admin-metric-card">
                  <div className="admin-metric-header">
                    <span className="admin-metric-label">Registered Customers</span>
                    <div className="admin-metric-icon admin-metric-icon--blue"><Package size={18} /></div>
                  </div>
                  <div className="admin-metric-value">{report?.totalCustomers ?? 0}</div>
                  <div className="admin-metric-trend">{report?.totalProducts ?? 0} total catalog SKUs</div>
                </div>
              </div>

              <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
                <div className="admin-card-header">
                  <div className="admin-card-title">
                    <TrendingUp size={18} color="var(--admin-red)" />
                    Daily Order Revenue Trend
                  </div>
                </div>
                {dailyTrend.length === 0 ? (
                  <p style={{ color: 'var(--admin-text-muted)', padding: '1.5rem 0' }}>
                    No order revenue points recorded yet. Orders placed via checkout will plot automatically.
                  </p>
                ) : (
                  <div style={{ height: 280, width: '100%', marginTop: '1rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailyTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="date" stroke="#64748B" fontSize={11} />
                        <YAxis stroke="#64748B" fontSize={11} tickFormatter={(v) => `₹${v}`} />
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
                          formatter={(val) => formatCurrency(val)}
                        />
                        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#142D4E" fill="rgba(20, 45, 78, 0.14)" strokeWidth={2.5} activeDot={{ r: 6, fill: '#D62828' }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="admin-reports-split-grid">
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
                            <td colSpan={4} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '1.25rem' }}>
                              No payment records yet.
                            </td>
                          </tr>
                        ) : (
                          paymentBreakdown.map((p, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{p.provider}</td>
                              <td><span className="badge-status active">{p.status}</span></td>
                              <td>{p.count}</td>
                              <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{formatCurrency(p.amount)}</td>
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
                            <td colSpan={2} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '1.25rem' }}>
                              No orders recorded yet.
                            </td>
                          </tr>
                        ) : (
                          Object.entries(byStatus).map(([status, count]) => (
                            <tr key={status}>
                              <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{status}</td>
                              <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--admin-navy)' }}>{count}</td>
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
                  <Package size={18} color="var(--admin-red)" />
                  Category Catalog Distribution ({categoryBreakdown.length})
                </div>
              </div>
              {categoryBreakdown.length === 0 ? (
                <p style={{ color: 'var(--admin-text-muted)', padding: '1.5rem' }}>No category data available.</p>
              ) : (
                <>
                  <div style={{ height: 260, width: '100%', marginTop: '1rem', marginBottom: '1.5rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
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
                        <Bar dataKey="productCount" name="Products" fill="#D62828" radius={[4, 4, 0, 0]} />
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
                            <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{c.name}</td>
                            <td className="admin-mono" style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem' }}>{c.slug}</td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--admin-navy)' }}>{c.productCount}</td>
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
                  <Boxes size={18} color="var(--admin-amber)" />
                  Low Stock &amp; Out-of-Stock Items ({lowOrOutItems.length})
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
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '1.75rem' }}>
                          {(inventory?.items || []).length === 0
                            ? 'No products in catalog yet.'
                            : 'All catalog SKUs are above their low-stock thresholds.'}
                        </td>
                      </tr>
                    ) : (
                      lowOrOutItems.map((p) => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{p.name}</td>
                          <td>{p.brand}</td>
                          <td style={{ fontWeight: 800, color: Number(p.stock) <= 0 ? 'var(--admin-red)' : 'var(--admin-amber)' }}>{p.stock}</td>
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
                  <ShieldCheck size={18} color="var(--admin-navy)" />
                  Administrative Security &amp; Audit Trail ({auditLogs.length})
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
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '1.75rem' }}>
                          No administrative audit events logged yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                            {new Date(log.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td style={{ fontWeight: 600, color: 'var(--admin-navy)' }}>{log.actorEmail || 'System'}</td>
                          <td><span className="badge-status active">{log.action}</span></td>
                          <td className="admin-mono" style={{ fontSize: '0.76rem' }}>{log.entityType} {log.entityId ? `#${String(log.entityId).slice(0, 8)}` : ''}</td>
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
      </div>
    </AdminLayout>
  )
}
