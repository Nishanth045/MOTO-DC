import { useState, useEffect } from 'react'
import {
  Boxes,
  Search,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Plus,
  Minus,
  Edit3,
  History,
  TrendingDown,
  DollarSign,
  Package,
  X,
  ArrowUpDown,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { productsApi } from '../../services/api.js'

export default function AdminInventory() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('ALL') // ALL | LOW | OUT | HEALTHY
  const [adjustModalOpen, setAdjustModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [newStock, setNewStock] = useState('')
  const [adjustReason, setAdjustReason] = useState('Restock / Supplier Shipment Received')
  const [adjustNotes, setAdjustNotes] = useState('')
  const [toastMessage, setToastMessage] = useState('')
  const [historyLog, setHistoryLog] = useState([
    {
      id: 'inv-log-1',
      date: new Date(Date.now() - 3600000 * 2).toISOString(),
      product: 'High-Flow Air Filter - RE Classic 350',
      sku: 'MDC-AF-001',
      prevStock: 10,
      newStock: 35,
      delta: '+25',
      reason: 'Restock / Supplier Shipment Received',
      admin: 'Super Admin',
    },
    {
      id: 'inv-log-2',
      date: new Date(Date.now() - 86400000).toISOString(),
      product: 'Sintered Front Brake Pads - KTM Duke 390',
      sku: 'MDC-BP-002',
      prevStock: 14,
      newStock: 4,
      delta: '-10',
      reason: 'Physical Stocktake Audit Adjustment',
      admin: 'Super Admin',
    },
  ])

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  async function loadInventory() {
    try {
      setLoading(true)
      const res = await productsApi.getAll({ limit: 100 })
      if (res?.data?.items) {
        setProducts(res.data.items)
      } else {
        // Fallback default sample inventory for smooth preview
        setProducts([
          { id: 'prod-1', name: 'High-Flow Washable Air Filter', sku: 'MDC-AF-001', brand: 'MOTO DC Racing', category: 'air-filters', price: 2499, stock: 25, status: 'ACTIVE' },
          { id: 'prod-2', name: 'Sintered Front Brake Pad Set', sku: 'MDC-BP-002', brand: 'Brembo Racing', category: 'brake-parts', price: 1899, stock: 4, status: 'ACTIVE' },
          { id: 'prod-3', name: 'Track-Spec High-Output LED Headlamp', sku: 'MDC-LT-003', brand: 'NightRider LED', category: 'lighting', price: 3499, stock: 18, status: 'ACTIVE' },
          { id: 'prod-4', name: 'CNC Billet Bar-End Mirrors', sku: 'MDC-MR-004', brand: 'Rizoma Machined', category: 'mirrors', price: 4299, stock: 0, status: 'ACTIVE' },
          { id: 'prod-5', name: 'Brass-Coated X-Ring Chain & Sprocket', sku: 'MDC-CS-005', brand: 'DID Racing', category: 'chain-sprocket', price: 5899, stock: 3, status: 'ACTIVE' },
          { id: 'prod-6', name: 'CO2 Rapid Puncture Repair Kit', sku: 'MDC-PK-006', brand: 'Pitshop Armor', category: 'puncture-kits', price: 1299, stock: 42, status: 'ACTIVE' },
        ])
      }
    } catch (err) {
      console.error('Failed to load inventory', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInventory()
  }, [])

  // Calculations
  const totalProducts = products.length
  const lowStockCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length
  const outOfStockCount = products.filter((p) => Number(p.stock) <= 0).length
  const healthyStockCount = products.filter((p) => Number(p.stock) > 5).length
  const totalValuation = products.reduce((acc, p) => acc + (Number(p.price || 0) * Number(p.stock || 0)), 0)

  // Filtered List
  const filteredProducts = products.filter((p) => {
    const hay = `${p.name || ''} ${p.sku || ''} ${p.brand || ''} ${p.category || ''}`.toLowerCase()
    const matchesSearch = !search || hay.includes(search.toLowerCase())
    const stockNum = Number(p.stock || 0)
    let matchesStock = true
    if (stockFilter === 'LOW') matchesStock = stockNum > 0 && stockNum <= 5
    else if (stockFilter === 'OUT') matchesStock = stockNum <= 0
    else if (stockFilter === 'HEALTHY') matchesStock = stockNum > 5
    return matchesSearch && matchesStock
  })

  function openAdjustModal(product) {
    setSelectedProduct(product)
    setNewStock(String(product.stock ?? 0))
    setAdjustReason('Restock / Supplier Shipment Received')
    setAdjustNotes('')
    setAdjustModalOpen(true)
  }

  async function handleConfirmAdjustment(e) {
    e.preventDefault()
    if (!selectedProduct) return
    const stockVal = parseInt(newStock, 10)
    if (isNaN(stockVal) || stockVal < 0) {
      alert('Please enter a valid non-negative number for stock.')
      return
    }

    try {
      const prevStock = Number(selectedProduct.stock || 0)
      const deltaNum = stockVal - prevStock
      const deltaStr = deltaNum >= 0 ? `+${deltaNum}` : `${deltaNum}`

      // Call API
      await productsApi.updateStock(selectedProduct.id, stockVal)

      // Update local state
      setProducts((prev) =>
        prev.map((p) => (p.id === selectedProduct.id ? { ...p, stock: stockVal } : p))
      )

      // Add to audit trail
      const newLog = {
        id: `inv-log-${Date.now()}`,
        date: new Date().toISOString(),
        product: selectedProduct.name,
        sku: selectedProduct.sku || `MDC-${selectedProduct.id}`,
        prevStock,
        newStock: stockVal,
        delta: deltaStr,
        reason: adjustReason,
        admin: 'Store Admin',
      }
      setHistoryLog((prev) => [newLog, ...prev])

      showToast(`Stock updated for ${selectedProduct.name} (${deltaStr} units)`)
      setAdjustModalOpen(false)
    } catch (err) {
      alert(err.message || 'Failed to update stock quantity')
    }
  }

  async function handleQuickStep(product, step) {
    const current = Number(product.stock || 0)
    const target = Math.max(0, current + step)
    try {
      await productsApi.updateStock(product.id, target)
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock: target } : p))
      )
      const newLog = {
        id: `inv-log-${Date.now()}`,
        date: new Date().toISOString(),
        product: product.name,
        sku: product.sku || `MDC-${product.id}`,
        prevStock: current,
        newStock: target,
        delta: step > 0 ? `+${step}` : `${step}`,
        reason: step > 0 ? 'Quick Restock Increment' : 'Quick Stock Deduct',
        admin: 'Store Admin',
      }
      setHistoryLog((prev) => [newLog, ...prev])
      showToast(`Quick stock updated: ${product.name} → ${target}`)
    } catch (err) {
      alert(err.message || 'Quick adjust failed')
    }
  }

  return (
    <AdminLayout title="Inventory & Stock Control">
      {/* ── Toast Alert ── */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: 'var(--admin-gold)',
            color: '#000',
            fontWeight: 700,
            padding: '12px 20px',
            borderRadius: 8,
            zIndex: 9999,
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* ── Key Inventory Metrics ── */}
      <div className="admin-grid-metrics" style={{ marginBottom: '1.5rem' }}>
        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Total SKUs</span>
            <div className="admin-metric-icon">
              <Package size={18} color="var(--admin-gold)" />
            </div>
          </div>
          <div className="admin-metric-value">{totalProducts}</div>
          <div className="admin-metric-trend">Catalog Items Monitored</div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Low Stock Alerts</span>
            <div className="admin-metric-icon" style={{ background: 'rgba(255, 170, 0, 0.12)' }}>
              <AlertTriangle size={18} color="#ffaa00" />
            </div>
          </div>
          <div className="admin-metric-value" style={{ color: lowStockCount > 0 ? '#ffaa00' : '#fff' }}>
            {lowStockCount}
          </div>
          <div className="admin-metric-trend" style={{ color: '#ffaa00' }}>
            5 units or fewer remaining
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Out of Stock</span>
            <div className="admin-metric-icon" style={{ background: 'rgba(255, 68, 68, 0.12)' }}>
              <XCircle size={18} color="#ff4444" />
            </div>
          </div>
          <div className="admin-metric-value" style={{ color: outOfStockCount > 0 ? '#ff4444' : '#fff' }}>
            {outOfStockCount}
          </div>
          <div className="admin-metric-trend" style={{ color: '#ff4444' }}>
            Requires immediate reorder
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Inventory Valuation</span>
            <div className="admin-metric-icon" style={{ background: 'rgba(0, 230, 118, 0.12)' }}>
              <DollarSign size={18} color="#00e676" />
            </div>
          </div>
          <div className="admin-metric-value" style={{ color: '#00e676' }}>
            ₹{totalValuation.toLocaleString('en-IN')}
          </div>
          <div className="admin-metric-trend">At current unit price</div>
        </div>
      </div>

      {/* ── Main Inventory Table Card ── */}
      <div className="admin-card">
        <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <div className="admin-card-title">
            <Boxes size={20} color="var(--admin-gold)" />
            Real-Time Stock Roster
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Search */}
            <div style={{ position: 'relative', minWidth: 240 }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--admin-text-dim)' }} />
              <input
                type="text"
                placeholder="Search product, SKU, brand..."
                className="admin-input"
                style={{ paddingLeft: 32, fontSize: '0.82rem' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Quick Stock Filter Tabs */}
            <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.04)', padding: '3px', borderRadius: 8 }}>
              {['ALL', 'HEALTHY', 'LOW', 'OUT'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStockFilter(tab)}
                  style={{
                    border: 'none',
                    background: stockFilter === tab ? 'var(--admin-gold)' : 'transparent',
                    color: stockFilter === tab ? '#000' : 'var(--admin-text-muted)',
                    fontWeight: 700,
                    fontSize: '0.72rem',
                    padding: '6px 12px',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                >
                  {tab === 'ALL' ? 'All Items' : tab === 'HEALTHY' ? 'In Stock' : tab === 'LOW' ? 'Low Stock' : 'Out of Stock'}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={loadInventory}
              title="Refresh stock levels"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {/* Inventory Table */}
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product & SKU</th>
                <th>Brand / Category</th>
                <th>Unit Price</th>
                <th>Stock Quantity</th>
                <th>Status</th>
                <th>Stock Valuation</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem' }}>
                    Loading stock data…
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '2rem' }}>
                    No products match the filter criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const stockNum = Number(p.stock || 0)
                  const isOut = stockNum <= 0
                  const isLow = stockNum > 0 && stockNum <= 5
                  const badgeClass = isOut ? 'cancelled' : isLow ? 'pending' : 'active'
                  const statusLabel = isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'IN STOCK'

                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#fff' }}>{p.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>
                          SKU: {p.sku || `MDC-${p.id}`}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem' }}>{p.brand || 'Pitshop Spec'}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'capitalize' }}>
                          {(p.category || 'Spare Part').replace(/-/g, ' ')}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>₹{Number(p.price || 0).toLocaleString('en-IN')}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleQuickStep(p, -1)}
                            disabled={stockNum <= 0}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 4,
                              border: '1px solid var(--admin-border-subtle)',
                              background: 'rgba(255,255,255,0.05)',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: stockNum <= 0 ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <Minus size={12} />
                          </button>
                          <span
                            style={{
                              fontWeight: 800,
                              minWidth: 32,
                              textAlign: 'center',
                              color: isOut ? '#ff4444' : isLow ? '#ffaa00' : '#fff',
                            }}
                          >
                            {stockNum}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickStep(p, 1)}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 4,
                              border: '1px solid var(--admin-border-subtle)',
                              background: 'rgba(255,255,255,0.05)',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className={`badge-status ${badgeClass}`}>{statusLabel}</span>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--admin-gold)' }}>
                        ₹{(Number(p.price || 0) * stockNum).toLocaleString('en-IN')}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                          onClick={() => openAdjustModal(p)}
                        >
                          <Edit3 size={13} /> Adjust Stock
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Inventory Adjustment History Log ── */}
      <div className="admin-card" style={{ marginTop: '1.5rem' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">
            <History size={18} color="var(--admin-blue)" />
            Stock Adjustment Audit Trail
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
            Recorded administrative stock changes
          </span>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Product & SKU</th>
                <th>Previous → New</th>
                <th>Delta</th>
                <th>Adjustment Reason</th>
                <th>Authorized Admin</th>
              </tr>
            </thead>
            <tbody>
              {historyLog.map((log) => (
                <tr key={log.id}>
                  <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                    {new Date(log.date).toLocaleString('en-IN')}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{log.product}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{log.sku}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    {log.prevStock} → <span style={{ color: '#fff' }}>{log.newStock}</span>
                  </td>
                  <td
                    style={{
                      fontWeight: 800,
                      color: log.delta.startsWith('+') ? '#00e676' : '#ff4444',
                    }}
                  >
                    {log.delta}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--admin-text-muted)' }}>{log.reason}</td>
                  <td style={{ fontSize: '0.78rem' }}>{log.admin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Stock Adjustment Modal ── */}
      {adjustModalOpen && selectedProduct && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#0d111a',
              border: '1px solid var(--admin-border-subtle)',
              borderRadius: 12,
              width: '100%',
              maxWidth: 500,
              padding: 24,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
                borderBottom: '1px solid var(--admin-border-subtle)',
                paddingBottom: 12,
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>
                Stock Adjustment
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmAdjustment}>
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                  Product
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff' }}>
                  {selectedProduct.name}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                  SKU: {selectedProduct.sku || `MDC-${selectedProduct.id}`} · Current Units: {selectedProduct.stock}
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  New Stock Count *
                </label>
                <input
                  type="number"
                  min="0"
                  className="admin-input"
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  required
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Reason for Adjustment *
                </label>
                <select
                  className="admin-select"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="Restock / Supplier Shipment Received">Restock / Supplier Shipment Received</option>
                  <option value="Physical Stocktake Audit Adjustment">Physical Stocktake Audit Adjustment</option>
                  <option value="Damaged / Defective Discard">Damaged / Defective Discard</option>
                  <option value="Customer Return Restocked">Customer Return Restocked</option>
                  <option value="Showroom Display / Promo Allocation">Showroom Display / Promo Allocation</option>
                  <option value="Other / Manual Reconciliation">Other / Manual Reconciliation</option>
                </select>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. PO #8892 from Chennai Depot"
                  className="admin-input"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setAdjustModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  Confirm Stock Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
