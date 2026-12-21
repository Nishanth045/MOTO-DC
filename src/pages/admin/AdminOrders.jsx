import { useRef, useState, useEffect, useCallback } from 'react'
import {
  Search,
  Eye,
  Printer,
  RotateCcw,
  CheckCircle,
  X,
  MapPin,
  User,
  RefreshCw,
  Truck,
} from 'lucide-react'
import './orders.css'
import AdminLayout from './AdminLayout'
import { ordersApi, unwrapApiData } from '../../services/api'

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getOrderAddress(order) {
  const snap = order?.addressSnapshot && typeof order.addressSnapshot === 'object' ? order.addressSnapshot : {}
  const line = [order?.shippingAddressLine1, order?.shippingAddressLine2].filter(Boolean).join(', ')
  return {
    name: order?.shippingName || snap.name || order?.user?.name || 'Customer',
    phone: order?.shippingPhone || snap.phone || order?.user?.phone || 'N/A',
    line1: line || snap.line1 || snap.address || '',
    city: order?.shippingCity || snap.city || '',
    state: order?.shippingState || snap.state || '',
    postalCode: order?.shippingPostalCode || snap.postalCode || snap.pincode || '',
  }
}

export default function AdminOrders() {
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const requestId = useRef(0)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [toastMessage, setToastMessage] = useState('')

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [trackingNumber, setTrackingNumber] = useState('')
  const [carrier, setCarrier] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [saving, setSaving] = useState(false)

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3200)
  }

  const loadOrders = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const res = unwrapApiData(await ordersApi.getAll({
        page, limit: 25,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        search: search.trim() || undefined,
      }))
      const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []
      if (id !== requestId.current) return
      const pages = Math.max(1, res?.totalPages || 1)
      setTotalPages(pages)
      if (page > pages) setPage(pages)
      setOrders(items)
    } catch (err) {
      if (id !== requestId.current) return
      setOrders([])
      setError(err.message || 'Unable to load orders')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [statusFilter, search, page])

  useEffect(() => {
    const timer = setTimeout(loadOrders, search.trim() ? 250 : 0)
    return () => { clearTimeout(timer); requestId.current += 1 }
  }, [loadOrders, search])

  async function handleOpenDetail(ord) {
    setSelectedOrder(ord)
    setTrackingNumber(ord.trackingNumber || '')
    setCarrier(ord.carrier || '')
    setStatusNote('')
    setDetailModalOpen(true)
    try {
      const full = unwrapApiData(await ordersApi.getAdminById(ord.id))
      if (full && full.id) {
        setSelectedOrder(full)
        setTrackingNumber(full.trackingNumber || '')
        setCarrier(full.carrier || '')
      }
    } catch (err) {
      console.warn('Could not fetch full order detail', err)
    }
  }

  async function handleUpdateStatus(orderId, nextStatus) {
    if (nextStatus === 'CANCELLED' && !window.confirm('Cancel this order and return reserved items to stock?')) return
    setSaving(true)
    try {
      const updated = unwrapApiData(await ordersApi.updateStatus(orderId, nextStatus, {
        trackingNumber: trackingNumber.trim() || undefined,
        carrier: carrier.trim() || undefined,
        note: statusNote.trim() || undefined,
      }))
      if (updated) {
        setSelectedOrder(prev => prev?.id === orderId ? { ...prev, ...updated, items: prev.items, user: prev.user } : prev)
      }
      showToast(`Order status updated to ${nextStatus}`)
      await loadOrders()
    } catch (err) {
      alert(err.message || 'Failed to update order status')
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveTracking(e) {
    e.preventDefault()
    if (!selectedOrder) return
    await handleUpdateStatus(selectedOrder.id, selectedOrder.status)
  }

  async function handleRefundOrder(orderId) {
    const reason = window.prompt('Enter refund reason:', 'Customer requested refund')
    if (reason === null) return
    setSaving(true)
    try {
      const refunded = unwrapApiData(await ordersApi.refund(orderId, reason || 'Admin initiated refund'))
      if (refunded) setSelectedOrder(refunded)
      showToast('Order refunded and inventory restored')
      await loadOrders()
    } catch (err) {
      alert(err.message || 'Failed to process refund')
    } finally {
      setSaving(false)
    }
  }

  function handlePrintInvoice(order) {
    const printWindow = window.open('', '_blank')
    if (!printWindow) return
    const addr = getOrderAddress(order)
    const payMethod = order.payment?.method || order.payment?.provider || 'RAZORPAY'
    const payStatus = order.payment?.status || 'PENDING'
    const items = Array.isArray(order.items) ? order.items : []

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>MOTO DC - Tax Invoice #${escapeHtml(order.number || order.id)}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; color: #111; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #222; padding-bottom: 20px; margin-bottom: 24px; }
            .logo { font-size: 26px; font-weight: 900; letter-spacing: 2px; color: #142D4E; }
            .badge { display: inline-block; background: #D62828; color: #fff; padding: 3px 8px; font-weight: 800; font-size: 11px; border-radius: 3px; }
            table { width: 100%; border-collapse: collapse; margin: 24px 0; }
            th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; }
            th { background: #f8fafc; font-size: 12px; text-transform: uppercase; color: #475569; }
            .total-box { margin-left: auto; width: 280px; margin-top: 20px; border-top: 2px solid #222; padding-top: 10px; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 14px; }
            .grand-total { font-weight: 900; font-size: 18px; color: #000; border-top: 1px solid #ddd; padding-top: 8px; }
            .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 11px; color: #64748b; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="logo">MOTO DC <span class="badge">PITSHOP</span></div>
              <p style="margin: 4px 0; font-size: 13px; color: #555;">Genuine Motorcycle Spare Parts & Accessories</p>
              <p style="margin: 4px 0; font-size: 13px;"><strong>Order:</strong> ${escapeHtml(order.number || order.id)}</p>
              <p style="margin: 4px 0; font-size: 13px;"><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString('en-IN')}</p>
            </div>
            <div style="text-align: right;">
              <h3 style="margin: 0 0 6px 0; font-size: 14px; text-transform: uppercase;">Consignee</h3>
              <p style="margin: 2px 0; font-weight: 700;">${escapeHtml(addr.name)}</p>
              <p style="margin: 2px 0; font-size: 13px;">Phone: ${escapeHtml(addr.phone)}</p>
              <p style="margin: 2px 0; font-size: 13px;">${escapeHtml(addr.line1)}</p>
              <p style="margin: 2px 0; font-size: 13px;">${escapeHtml(addr.city)} ${escapeHtml(addr.state)} ${escapeHtml(addr.postalCode)}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item Description</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Rate (₹)</th>
                <th style="text-align: right;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((item) => {
                const baseName = item.product?.name || item.productId || 'Motorcycle Part'
                const vLabel = item.variantLabel || item.variant?.label
                const name = vLabel ? `${baseName} (${vLabel})` : baseName
                const unitPrice = Number(item.unitPrice || 0)
                const qty = Number(item.quantity || 1)
                return `
                  <tr>
                    <td><strong>${escapeHtml(name)}</strong></td>
                    <td style="text-align: center;">${qty}</td>
                    <td style="text-align: right;">₹${unitPrice.toLocaleString('en-IN')}</td>
                    <td style="text-align: right; font-weight: 700;">₹${(unitPrice * qty).toLocaleString('en-IN')}</td>
                  </tr>
                `
              }).join('')}
            </tbody>
          </table>

          <div class="total-box">
            <div class="total-row"><span>Subtotal:</span><span>₹${Number(order.subtotal || order.total || 0).toLocaleString('en-IN')}</span></div>
            <div class="total-row"><span>Shipping:</span><span>₹${Number(order.shipping || 0).toLocaleString('en-IN')}</span></div>
            <div class="total-row"><span>Tax:</span><span>₹${Number(order.tax || 0).toLocaleString('en-IN')}</span></div>
            <div class="total-row grand-total"><span>Total:</span><span>₹${Number(order.total || 0).toLocaleString('en-IN')}</span></div>
            <p style="margin-top: 8px; font-size: 12px; color: #16a34a; font-weight: 700;">Payment: ${escapeHtml(payMethod)} (${escapeHtml(payStatus)})</p>
          </div>

          <div class="footer">
            <p>Thank you for choosing MOTO DC.</p>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  return (
    <AdminLayout title="Order & Fulfillment Management">
      {toastMessage && (
        <div className="admin-toast">
          <CheckCircle size={16} color="#4ade80" />
          {toastMessage}
        </div>
      )}

      {error && (
        <div className="admin-alert-error">
          {error}
        </div>
      )}

      {/* Filters Bar */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ position: 'relative', flex: '1 1 280px' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--admin-text-dim)' }} />
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%', paddingLeft: '2.3rem' }}
              placeholder="Search by order #, tracking #, customer email..."
              value={search}
              aria-label="Search orders"
              onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <select
              className="admin-select"
              value={statusFilter}
              aria-label="Filter by order status"
              onChange={(e) => { setPage(1); setStatusFilter(e.target.value) }}
            >
              <option value="ALL">All Statuses</option>
              <option value="PAYMENT_PENDING">PAYMENT PENDING</option>
              <option value="PAID">PAID</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="REFUNDED">REFUNDED</option>
            </select>

            <button type="button" className="admin-btn admin-btn-secondary" aria-label="Refresh orders" onClick={loadOrders}>
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table fulfilment-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Order Status</th>
                <th>Payment</th>
                <th>Method</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading orders…
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No orders found matching criteria.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => {
                  const addr = getOrderAddress(ord)
                  const payStatus = ord.payment?.status || 'PENDING'
                  const payMethod = ord.payment?.method || ord.payment?.provider || 'ONLINE'
                  return (
                    <tr key={ord.id}>
                      <td data-label="Order">
                        <div className="admin-mono" style={{ fontWeight: 800, color: 'var(--admin-navy)' }}>{ord.number}</div>
                        {ord.trackingNumber && (
                          <div className="admin-mono" style={{ fontSize: '0.7rem', color: 'var(--admin-text-muted)' }}>
                            AWB: {ord.trackingNumber}
                          </div>
                        )}
                      </td>
                      <td data-label="Customer">
                        <div style={{ fontWeight: 600, color: 'var(--admin-navy)' }}>{ord.user?.name || addr.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)' }}>
                          {ord.user?.email || addr.phone}
                        </div>
                      </td>
                      <td data-label="Date" style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td data-label="Amount" style={{ fontWeight: 800, color: 'var(--admin-navy)' }}>
                        ₹{Number(ord.total || 0).toLocaleString('en-IN')}
                      </td>
                      <td data-label="Status">
                        <span className={`badge-status ${String(ord.status || 'PENDING').toLowerCase()}`}>
                          {ord.status || 'PENDING'}
                        </span>
                      </td>
                      <td data-label="Payment">
                        <span className={`badge-status ${String(payStatus).toLowerCase()}`}>
                          {payStatus}
                        </span>
                      </td>
                      <td data-label="Method" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                        {payMethod}
                      </td>
                      <td data-label="" style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                          onClick={() => handleOpenDetail(ord)}
                        >
                          <Eye size={14} /> View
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

      {totalPages > 1 && (
        <nav aria-label="Orders" className="order-pages">
          <button className="admin-btn admin-btn-secondary" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button className="admin-btn admin-btn-secondary" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}

      {/* Order Detail Modal */}
      {detailModalOpen && selectedOrder && (() => {
        const addr = getOrderAddress(selectedOrder)
        const payStatus = selectedOrder.payment?.status || 'PENDING'
        const payMethod = selectedOrder.payment?.method || selectedOrder.payment?.provider || 'ONLINE'
        const items = Array.isArray(selectedOrder.items) ? selectedOrder.items : []
        return (
          <div className="admin-modal-backdrop">
            <div
              className="admin-modal-dialog order-detail"
              style={{
                maxWidth: 760,
                maxHeight: '90vh',
                overflowY: 'auto',
                padding: 24,
              }}
            >
              <div className="admin-modal-header">
                <div>
                  <h2 className="admin-modal-title admin-mono">
                    Order {selectedOrder.number}
                  </h2>
                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                    Placed on {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  className="admin-modal-close"
                  aria-label="Close order details"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Status & Tracking Bar */}
              <form onSubmit={handleSaveTracking} className="admin-subpanel" style={{ padding: 14, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--admin-text-muted)', textTransform: 'uppercase' }}>
                      Order Status:
                    </span>
                    <select
                      className="admin-select"
                      style={{ marginLeft: 8, padding: '6px 10px', fontSize: '0.82rem' }}
                      aria-label="Order status"
                      value={selectedOrder.status}
                      disabled={saving || ['CANCELLED', 'REFUNDED'].includes(selectedOrder.status)}
                      onChange={(e) => handleUpdateStatus(selectedOrder.id, e.target.value)}
                    >
                      {[...new Set([selectedOrder.status, ...(selectedOrder.status === 'PAYMENT_PENDING' ? [] : ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']),
                        ...(['PAYMENT_PENDING', 'CONFIRMED', 'PROCESSING'].includes(selectedOrder.status) && payStatus !== 'CAPTURED' ? ['CANCELLED'] : [])
                      ])].map(status => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </div>

                  <div style={{ fontSize: '0.8rem' }}>
                    <span style={{ color: 'var(--admin-text-muted)', marginRight: 6 }}>PAYMENT:</span>
                    <span className={`badge-status ${String(payStatus).toLowerCase()}`}>{payMethod} · {payStatus}</span>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Courier / Carrier (e.g. Delhivery)"
                    className="admin-input"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Tracking / AWB Number"
                    className="admin-input"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Status Note (optional)"
                    className="admin-input"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                  <button type="submit" className="admin-btn admin-btn-secondary" disabled={saving || ['CANCELLED', 'REFUNDED'].includes(selectedOrder.status)} style={{ fontSize: '0.78rem' }}>
                    <Truck size={14} /> Save Tracking
                  </button>
                </div>
              </form>

              {/* Rider & Delivery Info */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 16 }}>
                <div className="admin-subpanel" style={{ padding: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8, fontSize: '0.82rem', color: 'var(--admin-navy)' }}>
                    <User size={15} /> Customer Details
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--admin-navy)', fontWeight: 700 }}>{selectedOrder.user?.name || addr.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Email: {selectedOrder.user?.email || '—'}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Phone: {addr.phone}</div>
                  {selectedOrder.payment?.providerPaymentId && (
                    <div className="admin-mono" style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)', marginTop: 4 }}>
                      Payment Ref: {selectedOrder.payment.providerPaymentId}
                    </div>
                  )}
                </div>

                <div className="admin-subpanel" style={{ padding: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8, fontSize: '0.82rem', color: 'var(--admin-navy)' }}>
                    <MapPin size={15} /> Shipping Address
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--admin-navy)', fontWeight: 600 }}>{addr.line1 || 'No address snapshot'}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                    {[addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
                  </div>
                </div>
              </div>

              {/* Order Items Table */}
              <h4 style={{ margin: '16px 0 8px 0', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--admin-text-muted)' }}>
                Ordered Items ({items.length})
              </h4>
              <div className="admin-table-container">
                <table className="admin-table fulfilment-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th style={{ textAlign: 'right' }}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td data-label="Product" style={{ fontWeight: 600, color: 'var(--admin-navy)' }}>
                          {item.product?.name || item.productId}
                          {(item.variantLabel || item.variant?.label) && (
                            <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                              Option: {item.variantLabel || item.variant?.label}
                              {item.variant?.sku ? ` · ${item.variant.sku}` : ''}
                            </span>
                          )}
                        </td>
                        <td data-label="Quantity">{item.quantity}</td>
                        <td data-label="Unit price">₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                        <td data-label="Subtotal" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--admin-navy)' }}>
                          ₹{(Number(item.unitPrice || 0) * Number(item.quantity || 1)).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                <div style={{ width: 250, display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.82rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--admin-text-muted)' }}>Subtotal:</span>
                    <span>₹{Number(selectedOrder.subtotal || 0).toLocaleString('en-IN')}</span>
                  </div>
                  {Number(selectedOrder.discount || 0) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--admin-green)' }}>
                      <span>Discount:</span>
                      <span>-₹{Number(selectedOrder.discount).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--admin-text-muted)' }}>Shipping:</span>
                    <span>₹{Number(selectedOrder.shipping || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--admin-text-muted)' }}>Tax:</span>
                    <span>₹{Number(selectedOrder.tax || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--admin-border-subtle)', paddingTop: 6, fontWeight: 800, fontSize: '1rem', color: 'var(--admin-navy)' }}>
                    <span>Total:</span>
                    <span style={{ color: 'var(--admin-red)' }}>₹{Number(selectedOrder.total || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, borderTop: '1px solid var(--admin-border-subtle)', paddingTop: 16, flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => handlePrintInvoice(selectedOrder)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Printer size={15} /> Print Invoice
                  </button>
                  {selectedOrder.status !== 'REFUNDED' && selectedOrder.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      disabled={saving}
                      onClick={() => handleRefundOrder(selectedOrder.id)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <RotateCcw size={14} /> Process Refund
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setDetailModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </AdminLayout>
  )
}
