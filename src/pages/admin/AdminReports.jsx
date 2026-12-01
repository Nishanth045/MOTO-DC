import { useState, useEffect } from 'react'
import {
  BarChart3,
  TrendingUp,
  Download,
  Calendar,
  DollarSign,
  Package,
  ShoppingCart,
  Users,
  Boxes,
  Printer,
  ArrowUpRight,
  Filter,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
import AdminLayout from './AdminLayout.jsx'
import { analyticsApi, ordersApi } from '../../services/api.js'

const monthlyRevenueData = [
  { month: 'Oct 2025', revenue: 142000, orders: 48, profit: 42600 },
  { month: 'Nov 2025', revenue: 189000, orders: 62, profit: 56700 },
  { month: 'Dec 2025', revenue: 245000, orders: 84, profit: 73500 },
  { month: 'Jan 2026', revenue: 210000, orders: 71, profit: 63000 },
  { month: 'Feb 2026', revenue: 278000, orders: 95, profit: 83400 },
  { month: 'Mar 2026', revenue: 342000, orders: 118, profit: 102600 },
]

const categoryRevenueData = [
  { category: 'Air Filters', sales: 94000, units: 38 },
  { category: 'Brake Pads', sales: 86500, units: 45 },
  { category: 'Lighting & Aux', sales: 64200, units: 21 },
  { category: 'Chain & Sprocket', sales: 52800, units: 14 },
  { category: 'Engine Spares', sales: 34500, units: 28 },
  { category: 'Mirrors & CNC', sales: 29000, units: 19 },
]

const paymentMethodStats = [
  { method: 'UPI (GPay / PhonePe / QR)', share: '64%', amount: '₹2,18,880', status: 'Instant' },
  { method: 'Credit & Debit Cards', share: '22%', amount: '₹75,240', status: 'Processed' },
  { method: 'Cash on Delivery (COD)', share: '10%', amount: '₹34,200', status: 'Pending Delivery' },
  { method: 'Net Banking', share: '4%', amount: '₹13,680', status: 'Settled' },
]

export default function AdminReports() {
  const [activeTab, setActiveTab] = useState('sales') // 'sales' | 'products' | 'inventory' | 'orders' | 'customers'
  const [dateRange, setDateRange] = useState('30d')
  const [loading, setLoading] = useState(false)

  function formatCurrency(val) {
    return `₹${Number(val || 0).toLocaleString('en-IN')}`
  }

  function handleExportCsv() {
    const csvContent = "data:text/csv;charset=utf-8," + 
      "Month,Revenue,Orders,Profit\n" +
      monthlyRevenueData.map(e => `${e.month},${e.revenue},${e.orders},${e.profit}`).join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `moto_dc_${activeTab}_report.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function handlePrint() {
    window.print()
  }

  return (
    <AdminLayout title="Reports & Financial Analytics">
      {/* ── Top Bar Controls ── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        {/* Report Sub-Tabs */}
        <div style={{ display: 'flex', gap: '6px', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: 8 }}>
          {[
            { id: 'sales', label: 'Sales & Revenue', icon: <TrendingUp size={14} /> },
            { id: 'products', label: 'Products & Spares', icon: <Package size={14} /> },
            { id: 'inventory', label: 'Inventory Turnover', icon: <Boxes size={14} /> },
            { id: 'orders', label: 'Order Analytics', icon: <ShoppingCart size={14} /> },
            { id: 'customers', label: 'Customer Cohorts', icon: <Users size={14} /> },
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
                transition: 'all 0.15s ease',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Action Buttons: Date Range & Export */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select
            className="admin-select"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            style={{ fontSize: '0.8rem', padding: '6px 12px' }}
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="quarter">This Quarter</option>
            <option value="ytd">Year to Date (2026)</option>
          </select>

          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={handleExportCsv}
            style={{ fontSize: '0.8rem' }}
          >
            <Download size={14} /> Export CSV
          </button>

          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={handlePrint}
            style={{ fontSize: '0.8rem' }}
          >
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      {/* ── TAB 1: SALES & REVENUE ── */}
      {activeTab === 'sales' && (
        <>
          {/* Key Metrics */}
          <div className="admin-grid-metrics" style={{ marginBottom: '1.5rem' }}>
            <div className="admin-metric-card">
              <div className="admin-metric-header">
                <span className="admin-metric-label">Gross Revenue (Period)</span>
                <div className="admin-metric-icon">
                  <DollarSign size={18} color="var(--admin-gold)" />
                </div>
              </div>
              <div className="admin-metric-value" style={{ color: 'var(--admin-gold)' }}>
                ₹3,42,000
              </div>
              <div className="admin-metric-trend" style={{ color: '#00e676' }}>
                <ArrowUpRight size={14} /> +23% vs previous month
              </div>
            </div>

            <div className="admin-metric-card">
              <div className="admin-metric-header">
                <span className="admin-metric-label">Total Orders Completed</span>
                <div className="admin-metric-icon">
                  <ShoppingCart size={18} color="var(--admin-blue)" />
                </div>
              </div>
              <div className="admin-metric-value">118 Orders</div>
              <div className="admin-metric-trend" style={{ color: '#00e676' }}>
                <ArrowUpRight size={14} /> +18.4% volume growth
              </div>
            </div>

            <div className="admin-metric-card">
              <div className="admin-metric-header">
                <span className="admin-metric-label">Average Order Value (AOV)</span>
                <div className="admin-metric-icon">
                  <TrendingUp size={18} color="#00e676" />
                </div>
              </div>
              <div className="admin-metric-value">₹2,898</div>
              <div className="admin-metric-trend">Across performance & spare parts</div>
            </div>

            <div className="admin-metric-card">
              <div className="admin-metric-header">
                <span className="admin-metric-label">Gross Profit Margin</span>
                <div className="admin-metric-icon">
                  <BarChart3 size={18} color="#a855f7" />
                </div>
              </div>
              <div className="admin-metric-value">30.0%</div>
              <div className="admin-metric-trend">₹1,02,600 estimated net margin</div>
            </div>
          </div>

          {/* Revenue Chart */}
          <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
            <div className="admin-card-header">
              <div className="admin-card-title">
                <TrendingUp size={18} color="var(--admin-gold)" />
                Monthly Revenue & Profit Progression
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
                Figures reported in INR (₹)
              </span>
            </div>

            <div style={{ height: 300, width: '100%', marginTop: '1rem' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenueData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#c5a059" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#c5a059" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorProf" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00e676" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#00e676" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0e121b', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 8, fontSize: 12 }}
                    formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" name="Total Sales" stroke="#c5a059" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
                  <Area type="monotone" dataKey="profit" name="Gross Profit" stroke="#00e676" strokeWidth={2} fillOpacity={1} fill="url(#colorProf)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Payment Split & Financial Distribution */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
            <div className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-title">Payment Method Share</div>
              </div>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Gateway</th>
                      <th>Share</th>
                      <th>Volume</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentMethodStats.map((p, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{p.method}</td>
                        <td style={{ fontWeight: 800, color: 'var(--admin-gold)' }}>{p.share}</td>
                        <td>{p.amount}</td>
                        <td>
                          <span className="badge-status active">{p.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-title">Monthly Revenue Ledger</div>
              </div>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Orders</th>
                      <th>Gross Revenue</th>
                      <th>Profit Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRevenueData.map((row, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{row.month}</td>
                        <td>{row.orders}</td>
                        <td style={{ fontWeight: 800, color: 'var(--admin-gold)' }}>
                          {formatCurrency(row.revenue)}
                        </td>
                        <td style={{ color: '#00e676', fontWeight: 700 }}>
                          {formatCurrency(row.profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── TAB 2: PRODUCTS & SPARES ── */}
      {activeTab === 'products' && (
        <>
          <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
            <div className="admin-card-header">
              <div className="admin-card-title">
                <Package size={18} color="var(--admin-gold)" />
                Sales Volume by Category
              </div>
            </div>
            <div style={{ height: 280, width: '100%', marginTop: '1rem' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryRevenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="category" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0e121b', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 8, fontSize: 12 }}
                    formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                  />
                  <Bar dataKey="sales" name="Revenue (₹)" fill="#c5a059" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <div className="admin-card-title">Top-Selling Performance Spares</div>
            </div>
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Part Name</th>
                    <th>Category</th>
                    <th>Units Sold</th>
                    <th>Gross Revenue</th>
                    <th>Return / Refund Rate</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 700 }}>High-Flow Washable Air Filter</td>
                    <td>Air Filters</td>
                    <td>38 units</td>
                    <td style={{ color: 'var(--admin-gold)', fontWeight: 800 }}>₹94,962</td>
                    <td><span className="badge-status active">0.0%</span></td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700 }}>Sintered Front Brake Pad Set</td>
                    <td>Brake Parts</td>
                    <td>45 units</td>
                    <td style={{ color: 'var(--admin-gold)', fontWeight: 800 }}>₹85,455</td>
                    <td><span className="badge-status active">0.4%</span></td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700 }}>Track-Spec Auxiliary LED Kit</td>
                    <td>Lighting</td>
                    <td>21 units</td>
                    <td style={{ color: 'var(--admin-gold)', fontWeight: 800 }}>₹73,479</td>
                    <td><span className="badge-status active">0.0%</span></td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700 }}>DID Brass Heavy-Duty Drive Chain</td>
                    <td>Chain & Sprocket</td>
                    <td>14 units</td>
                    <td style={{ color: 'var(--admin-gold)', fontWeight: 800 }}>₹82,586</td>
                    <td><span className="badge-status active">0.0%</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── TAB 3: INVENTORY TURNOVER ── */}
      {activeTab === 'inventory' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">
              <Boxes size={18} color="var(--admin-blue)" />
              Inventory Velocity & Reorder Recommendations
            </div>
          </div>
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product Category</th>
                  <th>Current Stock Units</th>
                  <th>Monthly Run Rate</th>
                  <th>Days of Supply</th>
                  <th>Recommended Reorder</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: 700 }}>High-Flow Air Filters</td>
                  <td>25 units</td>
                  <td>38 / month</td>
                  <td><span className="badge-status pending">19 Days</span></td>
                  <td style={{ color: '#00e676', fontWeight: 700 }}>Order +50 units</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 700 }}>Sintered Brake Pads</td>
                  <td>4 units</td>
                  <td>45 / month</td>
                  <td><span className="badge-status cancelled">3 Days (CRITICAL)</span></td>
                  <td style={{ color: '#ff4444', fontWeight: 800 }}>Order +75 units immediately</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 700 }}>LED Auxiliary Lighting</td>
                  <td>18 units</td>
                  <td>21 / month</td>
                  <td><span className="badge-status active">26 Days</span></td>
                  <td style={{ color: '#00e676', fontWeight: 700 }}>Order +25 units</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 700 }}>CNC Bar-End Mirrors</td>
                  <td>0 units</td>
                  <td>19 / month</td>
                  <td><span className="badge-status cancelled">0 Days (STOCKOUT)</span></td>
                  <td style={{ color: '#ff4444', fontWeight: 800 }}>Order +30 units immediately</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 4: ORDER ANALYTICS ── */}
      {activeTab === 'orders' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">Order Lifecycle & Fulfillment Status</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', padding: '1rem 0' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                Average Dispatch Time
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff', marginTop: 4 }}>
                4.2 Hours
              </div>
              <div style={{ fontSize: '0.75rem', color: '#00e676' }}>Same-day dispatch rate: 94%</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                Delivery Success Rate
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#00e676', marginTop: 4 }}>
                98.8%
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>Through Delhivery & Bluedart</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                Cancellation Rate
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#00e676', marginTop: 4 }}>
                1.2%
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>Significantly below industry avg</div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 5: CUSTOMER COHORTS ── */}
      {activeTab === 'customers' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">Customer Acquisition & Retention Metrics</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', padding: '1rem 0' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                New Customer Registrations
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff', marginTop: 4 }}>
                +84 Riders
              </div>
              <div style={{ fontSize: '0.75rem', color: '#00e676' }}>+15% increase in 30 days</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                Repeat Buyer Rate
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--admin-gold)', marginTop: 4 }}>
                41.6%
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>High brand affinity & trust</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                Customer Lifetime Value (LTV)
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#00e676', marginTop: 4 }}>
                ₹8,450
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>Average spend per rider</div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
