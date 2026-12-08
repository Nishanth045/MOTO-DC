import { useState, useEffect, useCallback } from 'react'
import {
  Boxes,
  AlertTriangle,
  XCircle,
  Search,
  RefreshCw,
  Edit3,
  Plus,
  Minus,
  History,
  DollarSign,
  X,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { inventoryApi, unwrapApiData } from '../../services/api'

export default function AdminInventory() {
  const [products, setProducts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [metrics, setMetrics] = useState({
    totalSKUs: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    valuation: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('ALL')
  const [toastMessage, setToastMessage] = useState('')

  const [adjustModalOpen, setAdjustModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [newStock, setNewStock] = useState('')
  const [adjustReason, setAdjustReason] = useState('Restock / Supplier Shipment Received')
  const [adjustNotes, setAdjustNotes] = useState('')
  const [saving, setSaving] = useState(false)

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3200)
  }

  const loadInventory = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = unwrapApiData(await inventoryApi.getStatus())
      const items = Array.isArray(data?.items) ? data.items : []
      setProducts(items)
      setTransactions(Array.isArray(data?.transactions) ? data.transactions : [])
      setMetrics({
        totalSKUs: Number(data?.totalSKUs ?? items.length),
        lowStockCount: Number(data?.lowStockCount ?? items.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= (p.lowStockThreshold || 5)).length),
        outOfStockCount: Number(data?.outOfStockCount ?? items.filter((p) => Number(p.stock) <= 0).length),
        valuation: Number(data?.valuation ?? items.reduce((s, p) => s + Number(p.price || 0) * Number(p.stock || 0), 0)),
      })
    } catch (err) {
      console.error('Failed to load inventory status', err)
      setError(err.message || 'Unable to load inventory status')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInventory()
  }, [loadInventory])

  const filteredProducts = products.filter((p) => {
    const hay = `${p.name || ''} ${p.sku || ''} ${p.brand || ''} ${p.category || ''}`.toLowerCase()
    const matchesSearch = !search || hay.includes(search.toLowerCase())
    const stockNum = Number(p.stock || 0)
    const lowThreshold = Number(p.lowStockThreshold || 5)
    let matchesStock = true
    if (stockFilter === 'LOW') matchesStock = stockNum > 0 && stockNum <= lowThreshold
    else if (stockFilter === 'OUT') matchesStock = stockNum <= 0
    else if (stockFilter === 'HEALTHY') matchesStock = stockNum > lowThreshold
    return matchesSearch && matchesStock
  })

  function openAdjustModal(product) {
    setSelectedProduct(product)
    const variants = Array.isArray(product.variants) ? product.variants : []
    if (variants.length > 0) {
      const defVar = variants.find((v) => v.status === 'ACTIVE') || variants[0]
      setSelectedVariantId(defVar.id)
      setNewStock(String(defVar.stock ?? 0))
    } else {
      setSelectedVariantId('')
      setNewStock(String(product.stock ?? 0))
    }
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

    setSaving(true)
    try {
      const targetVariant = (selectedProduct.variants || []).find((v) => v.id === selectedVariantId)
      const prevStock = Number(targetVariant ? targetVariant.stock : (selectedProduct.stock || 0))
      const deltaNum = stockVal - prevStock
      const deltaStr = deltaNum >= 0 ? `+${deltaNum}` : `${deltaNum}`
      const combinedReason = adjustNotes.trim() ? `${adjustReason} — ${adjustNotes.trim()}` : adjustReason

      await inventoryApi.adjustStock(selectedProduct.id, stockVal, combinedReason, selectedVariantId || null)
      showToast(`Stock updated for ${selectedProduct.name}${targetVariant ? ` (${targetVariant.label})` : ''} (${deltaStr} units)`)
      setAdjustModalOpen(false)
      await loadInventory()
    } catch (err) {
      alert(err.message || 'Failed to update stock quantity')
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickStep(product, step) {
    const variants = Array.isArray(product.variants) ? product.variants : []
    if (variants.length > 1) {
      openAdjustModal(product)
      return
    }
    const singleVariant = variants.length === 1 ? variants[0] : null
    const current = Number(singleVariant ? singleVariant.stock : (product.stock || 0))
    const target = Math.max(0, current + step)
    try {
      const reason = step > 0 ? 'Quick Restock Increment' : 'Quick Stock Deduct'
      await inventoryApi.adjustStock(product.id, target, reason, singleVariant?.id || null)
      showToast(`Quick stock updated: ${product.name} → ${target}`)
      await loadInventory()
    } catch (err) {
      alert(err.message || 'Quick adjust failed')
    }
  }

  const hasLowStock = metrics.lowStockCount > 0
  const hasOutOfStock = metrics.outOfStockCount > 0

  return (
    <AdminLayout title="Inventory & Stock Control">
      <div className="admin-summary-scope admin-inventory-page">
      {toastMessage && (
        <div className="admin-toast" style={{ top: 'auto', bottom: 24 }}>
          {toastMessage}
        </div>
      )}

      {error && (
        <div className="admin-alert-error">
          {error}
        </div>
      )}

      {/* Key Inventory Metrics */}
      <div className="admin-grid-metrics">
        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Total SKUs</span>
            <div className="admin-metric-icon admin-metric-icon--gold">
              <PackageIcon />
            </div>
          </div>
          <div className="admin-metric-value">{metrics.totalSKUs}</div>
          <div className="admin-metric-trend">Catalog Items Monitored</div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Low Stock Alerts</span>
            <div className={`admin-metric-icon ${hasLowStock ? 'admin-metric-icon--amber' : 'admin-metric-icon--quiet'}`}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className={`admin-metric-value ${hasLowStock ? 'admin-metric-value--amber' : ''}`}>
            {metrics.lowStockCount}
          </div>
          <div className={`admin-metric-trend ${hasLowStock ? 'admin-metric-trend--amber' : ''}`}>
            At or below low-stock threshold
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Out of Stock</span>
            <div className={`admin-metric-icon ${hasOutOfStock ? 'admin-metric-icon--red' : 'admin-metric-icon--quiet'}`}>
              <XCircle size={18} />
            </div>
          </div>
          <div className={`admin-metric-value ${hasOutOfStock ? 'admin-metric-value--red' : ''}`}>
            {metrics.outOfStockCount}
          </div>
          <div className={`admin-metric-trend ${hasOutOfStock ? 'admin-metric-trend--red' : ''}`}>
            Requires restock
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Inventory Valuation</span>
            <div className="admin-metric-icon admin-metric-icon--green">
              <DollarSign size={18} />
            </div>
          </div>
          <div className="admin-metric-value admin-metric-value--green">
            ₹{Number(metrics.valuation || 0).toLocaleString('en-IN')}
          </div>
          <div className="admin-metric-trend">At current unit price</div>
        </div>
      </div>

      {/* Main Inventory Table Card */}
      <div className="admin-card">
        <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <div className="admin-card-title">
            <Boxes size={20} color="var(--admin-red)" />
            Live Stock Roster
          </div>

          <div className="admin-inventory-controls">
            <div className="admin-inventory-search">
              <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--admin-text-dim)' }} />
              <input
                type="text"
                placeholder="Search product, SKU, brand..."
                className="admin-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="admin-inventory-tabs">
              {['ALL', 'HEALTHY', 'LOW', 'OUT'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStockFilter(tab)}
                  className={`admin-inventory-tab ${stockFilter === tab ? 'is-active' : ''}`}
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
                    {products.length === 0 ? 'No products in catalog yet. Add a product first.' : 'No products match the filter criteria.'}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const stockNum = Number(p.stock || 0)
                  const lowThreshold = Number(p.lowStockThreshold || 5)
                  const isOut = stockNum <= 0
                  const isLow = stockNum > 0 && stockNum <= lowThreshold
                  const badgeClass = isOut ? 'cancelled' : isLow ? 'pending' : 'active'
                  const statusLabel = isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'IN STOCK'

                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{p.name}</div>
                        <div className="admin-mono" style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)' }}>
                          SKU: {p.sku || `MDC-${String(p.id).slice(0, 8)}`}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{p.brand || 'Moto DC'}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)', textTransform: 'capitalize' }}>
                          {String(p.category || 'Spare Part').replace(/-/g, ' ')}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>₹{Number(p.price || 0).toLocaleString('en-IN')}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleQuickStep(p, -1)}
                            disabled={stockNum <= 0}
                            className="admin-qty-step-btn"
                            aria-label={`Decrease stock for ${p.name}`}
                          >
                            <Minus size={12} />
                          </button>
                          <span
                            style={{
                              fontWeight: 800,
                              minWidth: 32,
                              textAlign: 'center',
                              color: isOut ? 'var(--admin-red)' : isLow ? 'var(--admin-amber)' : 'var(--admin-navy)',
                            }}
                          >
                            {stockNum}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickStep(p, 1)}
                            className="admin-qty-step-btn"
                            aria-label={`Increase stock for ${p.name}`}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className={`badge-status ${badgeClass}`}>{statusLabel}</span>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>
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

      {/* Inventory Adjustment History Log */}
      <div className="admin-card" style={{ marginTop: '1.5rem' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">
            <History size={18} color="var(--admin-blue)" />
            Stock Adjustment Audit Trail
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
            Persisted PostgreSQL inventory ledger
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
                <th>Reason / Reference</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.5rem' }}>
                    No inventory adjustments recorded yet.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const deltaNum = Number(tx.delta || 0)
                  const deltaLabel = deltaNum >= 0 ? `+${deltaNum}` : `${deltaNum}`
                  return (
                    <tr key={tx.id}>
                      <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                        {new Date(tx.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--admin-navy)' }}>{tx.product?.name || tx.productId}</div>
                        <div className="admin-mono" style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)' }}>
                          {tx.product?.sku || tx.product?.brand || ''}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {tx.previousStock} → <span style={{ color: 'var(--admin-navy)', fontWeight: 800 }}>{tx.newStock}</span>
                      </td>
                      <td
                        style={{
                          fontWeight: 800,
                          color: deltaNum >= 0 ? 'var(--admin-green)' : 'var(--admin-red)',
                        }}
                      >
                        {deltaLabel}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--admin-text-muted)' }}>
                        {tx.reason}
                        {tx.referenceId ? ` (${tx.referenceId})` : ''}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {adjustModalOpen && selectedProduct && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal-dialog" style={{ maxWidth: 500, padding: 24 }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                Stock Adjustment
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                className="admin-modal-close"
                aria-label="Close adjustment modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmAdjustment}>
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  Product
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--admin-navy)' }}>
                  {selectedProduct.name}
                </div>
                <div className="admin-mono" style={{ fontSize: '0.76rem', color: 'var(--admin-text-muted)' }}>
                  SKU: {selectedProduct.sku || `MDC-${String(selectedProduct.id).slice(0, 8)}`} · Current Units: {selectedProduct.stock}
                </div>
              </div>

              {Array.isArray(selectedProduct.variants) && selectedProduct.variants.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                    Option / Variant *
                  </label>
                  <select
                    className="admin-select"
                    value={selectedVariantId}
                    onChange={(e) => {
                      const nextId = e.target.value
                      setSelectedVariantId(nextId)
                      const matched = selectedProduct.variants.find((v) => v.id === nextId)
                      if (matched) setNewStock(String(matched.stock ?? 0))
                    }}
                    style={{ width: '100%' }}
                  >
                    {selectedProduct.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} (Current: {v.stock} · ₹{Number(v.price || 0).toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                  {saving ? 'Updating…' : 'Confirm Stock Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </AdminLayout>
  )
}

function PackageIcon() {
  return <Boxes size={18} />
}
