import { useState, useEffect } from 'react'
import {
  ShoppingCart,
  Search,
  Eye,
  CheckCircle,
  Clock,
  Truck,
  PackageCheck,
  AlertCircle,
  X,
  CreditCard,
  User,
  MapPin,
  Printer,
  FileText,
  RotateCcw,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { ordersApi } from '../../services/api.js'

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [paymentFilter, setPaymentFilter] = useState('ALL')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  async function loadOrders() {
    try {
      setLoading(true)
      const res = await ordersApi.getAll({
        search: search.trim() || undefined,
        status: statusFilter,
        paymentStatus: paymentFilter,
      })
      if (res?.data) {
        setOrders(res.data.items || [])
      }
    } catch (err) {
      console.error('Failed to load orders', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrders()
  }, [statusFilter, paymentFilter])

  function handleSearchSubmit(e) {
    e.preventDefault()
    loadOrders()
  }

  async function handleOpenDetail(ord) {
    try {
      const res = await ordersApi.getById(ord.order_id)
      setSelectedOrder(res?.data || ord)
      setDetailModalOpen(true)
    } catch (err) {
      setSelectedOrder(ord)
      setDetailModalOpen(true)
    }
  }

  async function handleUpdateStatus(orderId, newStatus) {
    try {
      await ordersApi.updateStatus(orderId, newStatus)
      showToast(`Order status updated to ${newStatus}`)
      loadOrders()
      if (selectedOrder) {
        setSelectedOrder((prev) => ({ ...prev, order_status: newStatus }))
      }
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleUpdatePayment(orderId, newPayStatus) {
    try {
      await ordersApi.updatePayment(orderId, newPayStatus)
      showToast(`Payment status updated to ${newPayStatus}`)
      loadOrders()
      if (selectedOrder) {
        setSelectedOrder((prev) => ({ ...prev, payment_status: newPayStatus }))
      }
    } catch (err) {
      alert(err.message)
    }
  }

  function handlePrintInvoice(order) {
    const printWindow = window.open('', '_blank')
    if (!printWindow) return
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>MOTO DC - Official Tax Invoice #${order.order_number}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; color: #111; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #222; padding-bottom: 20px; margin-bottom: 24px; }
            .logo { font-size: 26px; font-weight: 900; letter-spacing: 2px; }
            .badge { display: inline-block; background: #c5a059; color: #000; padding: 3px 8px; font-weight: 800; font-size: 11px; border-radius: 3px; }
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
              <p style="margin: 4px 0; font-size: 13px; color: #555;">High-Performance Motorcycle Spares & Gear</p>
              <p style="margin: 4px 0; font-size: 13px;"><strong>GSTIN:</strong> 33AAAAA0000A1Z5</p>
              <p style="margin: 4px 0; font-size: 13px;"><strong>Invoice / Order:</strong> ${order.order_number}</p>
              <p style="margin: 4px 0; font-size: 13px;"><strong>Date:</strong> ${new Date(order.created_at).toLocaleString('en-IN')}</p>
            </div>
            <div style="text-align: right;">
              <h3 style="margin: 0 0 6px 0; font-size: 14px; text-transform: uppercase;">Customer Consignee</h3>
              <p style="margin: 2px 0; font-weight: 700;">${order.shipping_name || 'Rider'}</p>
              <p style="margin: 2px 0; font-size: 13px;">Phone: ${order.shipping_phone || 'N/A'}</p>
              <p style="margin: 2px 0; font-size: 13px;">${order.shipping_address || ''}</p>
              <p style="margin: 2px 0; font-size: 13px;">${order.shipping_city || ''}, ${order.shipping_state || ''} - ${order.shipping_postal_code || ''}</p>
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
              ${(order.items || []).map(item => `
                <tr>
                  <td><strong>${item.product_name}</strong></td>
                  <td style="text-align: center;">${item.quantity}</td>
                  <td style="text-align: right;">₹${Number(item.unit_price).toLocaleString('en-IN')}</td>
                  <td style="text-align: right; font-weight: 700;">₹${Number(item.subtotal).toLocaleString('en-IN')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="total-box">
            <div class="total-row"><span>Subtotal:</span><span>₹${Number(order.subtotal || order.total_amount).toLocaleString('en-IN')}</span></div>
            <div class="total-row"><span>Shipping:</span><span>₹${Number(order.shipping_fee || 0).toLocaleString('en-IN')}</span></div>
            <div class="total-row grand-total"><span>Total Paid:</span><span>₹${Number(order.total_amount).toLocaleString('en-IN')}</span></div>
            <p style="margin-top: 8px; font-size: 12px; color: #16a34a; font-weight: 700;">Payment Mode: ${order.payment_method} (${order.payment_status})</p>
          </div>

          <div class="footer">
            <p>Thank you for choosing MOTO DC. Genuine Parts Guarantee · 100% Dyno & Track Tested.</p>
            <p>For support contact: support@motodc.co · +91 93630 66614</p>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  async function handleRefundOrder(orderId) {
    if (!window.confirm('Process refund for this order? This will mark payment and order status as REFUNDED.')) return
    try {
      await handleUpdatePayment(orderId, 'REFUNDED')
      await handleUpdateStatus(orderId, 'REFUNDED')
      showToast('Order and payment updated to REFUNDED')
    } catch (err) {
      alert(err.message || 'Refund processing failed')
    }
  }

  return (
    <AdminLayout title="Order Processing & Dispatch">
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 1000,
          background: 'linear-gradient(135deg, #1e293b, #0f172a)',
          border: '1px solid var(--admin-gold)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontWeight: 600,
          fontSize: '0.85rem',
        }}>
          <CheckCircle size={16} color="var(--admin-gold)" />
          {toastMessage}
        </div>
      )}

      {/* Filter Bar */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: '1 1 300px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%', paddingLeft: '2.4rem' }}
                placeholder="Search by order #, rider name, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--admin-text-dim)' }} />
            </div>
            <button type="submit" className="admin-btn admin-btn-secondary">
              Search
            </button>
          </form>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <select
              className="admin-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Order Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>

            <select
              className="admin-select"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="ALL">All Payment Statuses</option>
              <option value="PAID">PAID</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
              <option value="REFUNDED">REFUNDED</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Rider / Customer</th>
                <th>Date</th>
                <th>Total (INR)</th>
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
                orders.map((ord) => (
                  <tr key={ord.order_id}>
                    <td>
                      <div style={{ fontWeight: 800, color: '#fff' }}>{ord.order_number}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ord.shipping_name || 'Guest'}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{ord.shipping_phone}</div>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                      {new Date(ord.created_at).toLocaleDateString('en-IN')}
                    </td>
                    <td style={{ fontWeight: 800, color: 'var(--admin-gold)' }}>
                      ₹{Number(ord.total_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`badge-status ${(ord.order_status || 'PENDING').toLowerCase()}`}>
                        {ord.order_status || 'PENDING'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge-status ${(ord.payment_status || 'PENDING').toLowerCase()}`}>
                        {ord.payment_status || 'PENDING'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                      {ord.payment_method}
                    </td>
                    <td style={{ textAlign: 'right' }}>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Order Detail Modal ── */}
      {detailModalOpen && selectedOrder && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem',
        }}>
          <div style={{
            background: '#0d111a',
            border: '1px solid var(--admin-border-subtle)',
            borderRadius: 12,
            width: '100%',
            maxWidth: 720,
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: 24,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border-subtle)', paddingBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                  Order {selectedOrder.order_number}
                </h2>
                <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
                  Placed on {new Date(selectedOrder.created_at).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Quick Status Control Bar */}
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8, marginBottom: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>UPDATE ORDER STATUS:</span>
                <select
                  className="admin-select"
                  style={{ marginLeft: 8, padding: '4px 8px', fontSize: '0.8rem' }}
                  value={selectedOrder.order_status}
                  onChange={(e) => handleUpdateStatus(selectedOrder.order_id, e.target.value)}
                >
                  <option value="PENDING">PENDING</option>
                  <option value="CONFIRMED">CONFIRMED (Deducts Stock)</option>
                  <option value="PROCESSING">PROCESSING</option>
                  <option value="SHIPPED">SHIPPED</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>

              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>PAYMENT STATUS:</span>
                <select
                  className="admin-select"
                  style={{ marginLeft: 8, padding: '4px 8px', fontSize: '0.8rem' }}
                  value={selectedOrder.payment_status}
                  onChange={(e) => handleUpdatePayment(selectedOrder.order_id, e.target.value)}
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
            </div>

            {/* Rider & Delivery Info */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8, fontSize: '0.82rem', color: 'var(--admin-gold)' }}>
                  <User size={15} /> Customer Details
                </div>
                <div style={{ fontSize: '0.82rem', color: '#fff', fontWeight: 600 }}>{selectedOrder.shipping_name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Phone: {selectedOrder.shipping_phone}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Payment: {selectedOrder.payment_method}</div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 8, fontSize: '0.82rem', color: 'var(--admin-blue)' }}>
                  <MapPin size={15} /> Shipping Address
                </div>
                <div style={{ fontSize: '0.8rem', color: '#fff' }}>{selectedOrder.shipping_address}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                  {selectedOrder.shipping_city}, {selectedOrder.shipping_state} - {selectedOrder.shipping_postal_code}
                </div>
              </div>
            </div>

            {/* Order Items Table */}
            <h4 style={{ margin: '16px 0 8px 0', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--admin-text-dim)' }}>
              Ordered Items Snapshots ({selectedOrder.items?.length || 0})
            </h4>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Unit Price</th>
                  <th style={{ textAlign: 'right' }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(selectedOrder.items || []).map((item, idx) => (
                  <tr key={item.order_item_id || idx}>
                    <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>₹{Number(item.unit_price).toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--admin-gold)' }}>
                      ₹{Number(item.subtotal).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Order Totals Summary */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <div style={{ width: 240, display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--admin-text-dim)' }}>Subtotal:</span>
                  <span>₹{Number(selectedOrder.subtotal || 0).toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--admin-text-dim)' }}>Shipping:</span>
                  <span>₹{Number(selectedOrder.shipping_fee || 0).toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--admin-text-dim)' }}>Tax (GST 18%):</span>
                  <span>₹{Number(selectedOrder.tax_amount || 0).toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--admin-border-subtle)', paddingTop: 6, fontWeight: 800, fontSize: '1rem', color: '#fff' }}>
                  <span>Total Amount:</span>
                  <span style={{ color: 'var(--admin-gold)' }}>₹{Number(selectedOrder.total_amount || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions: Print Invoice, Refund, Close */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, borderTop: '1px solid var(--admin-border-subtle)', paddingTop: 16, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => handlePrintInvoice(selectedOrder)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Printer size={15} /> Print Official Invoice
                </button>
                {selectedOrder.payment_status !== 'REFUNDED' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    onClick={() => handleRefundOrder(selectedOrder.order_id)}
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
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
