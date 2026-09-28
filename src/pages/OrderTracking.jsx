/**
 * OrderTracking.jsx — Customer Order Tracking & History Portal
 * Route: /orders (or /orders?order=MDC...)
 */
import { useState, useEffect } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Truck,
  CheckCircle2,
  Clock,
  Package,
  MapPin,
  Phone,
  FileText,
  Printer,
  X,
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  ArrowRight,
  MessageSquare,
  CreditCard,
  QrCode,
  Banknote,
  Landmark,
  AlertCircle,
  RotateCcw,
} from 'lucide-react'
import { trackOrder, getMyOrders } from '../lib/api.js'
import '../order-tracking.css'

export default function OrderTracking() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialOrderQuery = searchParams.get('order') || ''

  const [searchInput, setSearchInput] = useState(initialOrderQuery)
  const [activeTab, setActiveTab] = useState(initialOrderQuery ? 'track' : 'my-orders')
  const [currentOrder, setCurrentOrder] = useState(null)
  const [myOrdersList, setMyOrdersList] = useState([])
  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [error, setError] = useState('')
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)

  // Fetch specific order by tracking reference
  async function handleLookup(orderRef) {
    const query = String(orderRef || searchInput).trim()
    if (!query) return

    setLoading(true)
    setError('')
    try {
      const res = await trackOrder(query)
      if (res?.data) {
        setCurrentOrder(res.data)
        setActiveTab('track')
        setSearchParams({ order: res.data.number || res.data.order_number })
      } else {
        setError(`No dispatch record found for "${query}". Check your order number.`)
      }
    } catch (err) {
      setError(err?.message || `No order found for "${query}". Verify your reference number.`)
    } finally {
      setLoading(false)
    }
  }

  // Load customer's past orders
  async function loadMyOrders() {
    setHistoryLoading(true)
    try {
      const res = await getMyOrders()
      if (Array.isArray(res?.data?.items)) {
        setMyOrdersList(res.data.items)
      } else if (Array.isArray(res?.data)) {
        setMyOrdersList(res.data)
      }
    } catch (err) {
      console.warn('Could not load user order history', err)
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    loadMyOrders()
    if (initialOrderQuery) {
      handleLookup(initialOrderQuery)
    }
  }, [initialOrderQuery])

  function handleFormSubmit(e) {
    e.preventDefault()
    handleLookup(searchInput)
  }

  function handleSelectFromHistory(order) {
    const ref = order.number || order.order_number || order.id
    setSearchInput(ref)
    handleLookup(ref)
  }

  function getStatusBadge(status) {
    const s = String(status || '').toUpperCase()
    if (s === 'PAID' || s === 'DELIVERED') {
      return <span className="order-status-pill status-paid">{s === 'PAID' ? 'Payment Verified' : 'Delivered'}</span>
    }
    if (s === 'CONFIRMED' || s === 'PROCESSING' || s === 'SHIPPED') {
      return <span className="order-status-pill status-processing">{s}</span>
    }
    return <span className="order-status-pill status-pending">{s || 'PENDING'}</span>
  }

  function formatCurrency(val) {
    const num = Number(val || 0)
    return `₹${num.toLocaleString('en-IN')}`
  }

  function formatDate(d) {
    if (!d) return '—'
    try {
      return new Date(d).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return String(d)
    }
  }

  return (
    <div className="order-tracking-page">
      {/* ── Top Hero Header ── */}
      <div className="tracking-header-hero">
        <div className="tracking-badge">
          <ShieldCheck size={14} /> Pitshop Logistics Radar
        </div>
        <h1 className="tracking-title">Track Hardware & Garage Orders</h1>
        <p className="tracking-subtitle">
          Real-time pre-delivery inspections, BlueDart courier dispatch, and instant GST invoices.
        </p>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="tracking-tabs">
        <button
          type="button"
          className={`tracking-tab-btn ${activeTab === 'track' ? 'active' : ''}`}
          onClick={() => setActiveTab('track')}
        >
          <Search size={15} /> Track By Number
        </button>
        <button
          type="button"
          className={`tracking-tab-btn ${activeTab === 'my-orders' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('my-orders')
            loadMyOrders()
          }}
        >
          <Package size={15} /> My Orders ({myOrdersList.length})
        </button>
      </div>

      {/* ── Search Bar Card (when on Track tab) ── */}
      {activeTab === 'track' && (
        <div className="tracking-search-card">
          <form className="tracking-search-form" onSubmit={handleFormSubmit}>
            <div className="tracking-input-wrapper">
              <Search size={18} className="tracking-search-icon" />
              <input
                type="text"
                className="tracking-search-input"
                placeholder="Enter Order ID (e.g. MDC8A92F, MOTO-89210)"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button type="submit" className="tracking-search-btn" disabled={loading}>
              {loading ? (
                <>
                  <RotateCcw size={16} className="spin-animate" /> Tracking...
                </>
              ) : (
                <>
                  Track Hardware <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {error && (
            <div style={{ marginTop: '1rem', padding: '0.8rem 1.2rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '8px', color: '#b91c1c', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}

      {/* ── Active Order Detail & Timeline View ── */}
      {activeTab === 'track' && currentOrder && (
        <div className="order-detail-card">
          {/* Header */}
          <div className="order-detail-header">
            <div>
              <p className="order-ref-label">Dispatch Verification</p>
              <div className="order-ref-num">
                {currentOrder.number || currentOrder.order_number}
                {getStatusBadge(currentOrder.status || currentOrder.order_status)}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <p className="order-ref-label">Booking Timestamp</p>
              <span style={{ fontSize: '0.9rem', color: '#cbd5e1' }}>
                {formatDate(currentOrder.createdAt || currentOrder.created_at)}
              </span>
            </div>
          </div>

          {/* Stepper Progress Timeline */}
          <div className="tracking-stepper-wrap">
            <div className="stepper-progress-bar">
              {(currentOrder.timeline || []).map((step, idx) => (
                <div
                  key={step.title || idx}
                  className={`stepper-step ${step.done ? 'done' : ''} ${step.active ? 'active' : ''}`}
                >
                  <div className="stepper-node">
                    {step.done ? '✓' : idx + 1}
                  </div>
                  <div className="stepper-title">{step.title}</div>
                  <div className="stepper-subtitle">{step.subtitle}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Courier & AWB Strip */}
          <div style={{ background: '#f1f5f9', padding: '1rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <Truck size={20} color="#c5a059" />
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Courier Partner</span>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
                  {currentOrder.courierPartner || 'BlueDart Express Pitshop Logistics'} &bull; <span style={{ fontFamily: 'var(--font-mono)' }}>AWB: {currentOrder.awbNumber || `BD${currentOrder.number}IN`}</span>
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <Clock size={18} color="#64748b" />
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Est. Delivery</span>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem', color: '#15803d' }}>
                  {formatDate(currentOrder.estimatedDelivery)}
                </p>
              </div>
            </div>
          </div>

          {/* Order Grid (Items + Summary) */}
          <div className="order-detail-grid">
            {/* Left: Itemized Parts */}
            <div>
              <h3 style={{ margin: '0 0 1.2rem', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                Hardware Components ({currentOrder.items?.length || 0})
              </h3>

              <div className="order-items-list">
                {(currentOrder.items || []).map((item, index) => {
                  const pName = item.name || item.product?.name || item.product_name || 'Motorcycle Component'
                  const pBrand = item.brand || item.product?.brand || 'Moto DC'
                  const pPrice = item.unitPrice || item.unit_price || item.price || 0
                  const pImg = item.image || item.product?.image || item.product?.images?.[0]?.url || '/motodc_racing.jpg'
                  return (
                    <div key={`${pName}-${index}`} className="order-item-row">
                      <img src={pImg} alt={pName} className="order-item-img" />
                      <div className="order-item-details">
                        <p className="order-item-brand">{pBrand}</p>
                        <h4 className="order-item-title">{pName}</h4>
                        <span className="order-item-qty">Quantity: <strong>{item.quantity || 1}</strong></span>
                      </div>
                      <div className="order-item-price">
                        {formatCurrency(pPrice * (item.quantity || 1))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right: Payment & Delivery Summary */}
            <div>
              <div className="order-summary-box">
                <div>
                  <h4 className="summary-heading">Financial Audit</h4>
                  <div className="summary-row">
                    <span>Parts Subtotal</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.subtotal || currentOrder.total - (currentOrder.tax || 0) - (currentOrder.shipping || 0))}</strong>
                  </div>
                  <div className="summary-row">
                    <span>GST (18% Central + State)</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.tax || Math.round((currentOrder.subtotal || 0) * 0.18))}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Express Secure Courier</span>
                    <strong style={{ fontFamily: 'var(--font-mono)', color: currentOrder.shipping === 0 ? '#15803d' : '#0f172a' }}>
                      {currentOrder.shipping === 0 ? 'FREE' : formatCurrency(currentOrder.shipping || 150)}
                    </strong>
                  </div>
                  <div className="summary-row total">
                    <span>Total Valuation</span>
                    <strong className="summary-total-val">{formatCurrency(currentOrder.total || currentOrder.total_amount)}</strong>
                  </div>
                </div>

                <div>
                  <h4 className="summary-heading">Destination & Recipient</h4>
                  <p style={{ margin: '0 0 0.3rem', fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                    {currentOrder.shippingName || currentOrder.shipping_name || 'Rider Customer'}
                  </p>
                  <p style={{ margin: '0 0 0.3rem', color: '#475569', fontSize: '0.84rem', lineHeight: 1.4 }}>
                    {currentOrder.shippingAddress || currentOrder.shipping_address || 'Moto DC Flagship Pitshop, Bengaluru'}
                  </p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}>
                    Phone: {currentOrder.shippingPhone || currentOrder.shipping_phone || '+91 86673 30747'}
                  </p>
                </div>

                <div>
                  <h4 className="summary-heading">Payment Protocol</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#0f172a', fontSize: '0.88rem' }}>
                    {currentOrder.paymentMethod === 'UPI' ? <QrCode size={18} color="#c5a059" /> :
                     currentOrder.paymentMethod === 'CARD' ? <CreditCard size={18} color="#c5a059" /> :
                     currentOrder.paymentMethod === 'COD' ? <Banknote size={18} color="#15803d" /> :
                     <Landmark size={18} color="#c5a059" />}
                    <span>
                      {currentOrder.paymentMethod || 'SECURE SIMULATED'} &bull;{' '}
                      <strong>{currentOrder.paymentStatus || 'VERIFIED'}</strong>
                    </span>
                  </div>
                </div>

                <div className="invoice-actions">
                  <button
                    type="button"
                    className="invoice-btn"
                    onClick={() => setInvoiceModalOpen(true)}
                  >
                    <FileText size={15} /> Official Tax Invoice
                  </button>
                  <a
                    href={`https://wa.me/918667330747?text=Hi%20Moto%20DC,%20I%20have%20an%20inquiry%20regarding%20my%20Order%20${currentOrder.number || currentOrder.order_number}.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="invoice-btn secondary"
                    style={{ textDecoration: 'none' }}
                  >
                    <MessageSquare size={15} color="#25D366" /> Pitshop Support
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── My Orders Tab (List View) ── */}
      {activeTab === 'my-orders' && (
        <div>
          {historyLoading ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#64748b' }}>
              <RotateCcw size={32} className="spin-animate" style={{ margin: '0 auto 1rem', display: 'block' }} />
              <p>Retrieving your garage order history...</p>
            </div>
          ) : myOrdersList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <Package size={48} style={{ opacity: 0.3, margin: '0 auto 1rem', display: 'block' }} />
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 0.5rem', color: '#0f172a' }}>No orders found</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                You have not placed an order yet, or you placed an order as a guest. Enter your order number in the Track tab!
              </p>
              <button
                type="button"
                className="tracking-search-btn"
                style={{ margin: '0 auto' }}
                onClick={() => navigate('/')}
              >
                Browse Curated Spares
              </button>
            </div>
          ) : (
            <div className="history-cards-list">
              {myOrdersList.map((ord) => {
                const ref = ord.number || ord.order_number || ord.id
                const itemsCount = ord.items?.length || 1
                return (
                  <div
                    key={ref}
                    className="history-card"
                    onClick={() => handleSelectFromHistory(ord)}
                  >
                    <div>
                      <div className="history-card-header">
                        <div>
                          <div className="history-order-num">{ref}</div>
                          <div className="history-order-date">{formatDate(ord.createdAt || ord.created_at)}</div>
                        </div>
                        {getStatusBadge(ord.status || ord.order_status)}
                      </div>

                      <p className="history-items-summary">
                        <strong>{itemsCount} {itemsCount === 1 ? 'part' : 'parts'}</strong> &bull; {ord.items?.[0]?.name || ord.items?.[0]?.product_name || 'Motorcycle Component'}
                        {itemsCount > 1 ? ` and ${itemsCount - 1} more` : ''}
                      </p>
                    </div>

                    <div className="history-card-footer">
                      <span className="history-card-total">{formatCurrency(ord.total || ord.total_amount)}</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#c5a059', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        Track Dispatch <ChevronRight size={15} />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Printable / Downloadable Tax Invoice Modal ── */}
      {invoiceModalOpen && currentOrder && (
        <div className="invoice-print-modal-backdrop" onClick={() => setInvoiceModalOpen(false)}>
          <div className="invoice-print-sheet" onClick={(e) => e.stopPropagation()}>
            {/* Controls */}
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.8rem' }}>
                <button
                  type="button"
                  className="invoice-btn"
                  onClick={() => window.print()}
                >
                  <Printer size={15} /> Print / Save as PDF
                </button>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setInvoiceModalOpen(false)}
                aria-label="Close invoice"
              >
                <X size={20} />
              </button>
            </div>

            {/* Printable Tax Invoice Content */}
            <div style={{ border: '2px solid #0f172a', padding: '2rem', borderRadius: '4px' }}>
              {/* Invoice Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0f172a', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.6rem', fontFamily: 'var(--font-heading)', letterSpacing: '0.04em' }}>
                    MOTO <span>DC</span> PITSHOP
                  </h2>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.78rem', color: '#475569' }}>
                    Moto DC Flagship Performance Workshop<br />
                    100 Feet Road, Indiranagar, Bengaluru, KA 560038<br />
                    <strong>GSTIN:</strong> 29AABCM8921P1Z8 | <strong>HSN:</strong> 8714.10.00
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ background: '#0f172a', color: '#ffffff', padding: '0.3rem 0.8rem', fontWeight: 800, fontSize: '0.75rem', letterSpacing: '0.1em', display: 'inline-block', marginBottom: '0.5rem' }}>
                    TAX INVOICE
                  </div>
                  <p style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 700 }}>
                    INV: {currentOrder.number || currentOrder.order_number}
                  </p>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                    Date: {formatDate(currentOrder.createdAt || currentOrder.created_at)}
                  </p>
                </div>
              </div>

              {/* Billed To / Shipped To */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div>
                  <strong style={{ textTransform: 'uppercase', fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '0.3rem' }}>Billed & Shipped To:</strong>
                  <strong>{currentOrder.shippingName || currentOrder.shipping_name || 'Rider Customer'}</strong><br />
                  {currentOrder.shippingAddress || currentOrder.shipping_address}<br />
                  {currentOrder.shippingCity || 'Bengaluru'}, {currentOrder.shippingState || 'Karnataka'} - {currentOrder.shippingPostalCode || '560038'}<br />
                  Phone: {currentOrder.shippingPhone || currentOrder.shipping_phone}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong style={{ textTransform: 'uppercase', fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '0.3rem' }}>Payment Status:</strong>
                  <span style={{ color: '#15803d', fontWeight: 800, fontSize: '1rem' }}>
                    {currentOrder.paymentStatus || 'PAID IN FULL'}
                  </span><br />
                  Method: {currentOrder.paymentMethod || 'ONLINE'}<br />
                  AWB: {currentOrder.awbNumber || `BD${currentOrder.number}IN`}
                </div>
              </div>

              {/* Items Table */}
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                    <th style={{ padding: '0.6rem' }}>Part Description</th>
                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>Qty</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Unit Rate</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(currentOrder.items || []).map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.6rem' }}>
                        <strong>{it.name || it.product?.name || 'Component'}</strong>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b' }}>{it.brand || it.product?.brand || 'Moto DC'}</span>
                      </td>
                      <td style={{ padding: '0.6rem', textAlign: 'center' }}>{it.quantity || 1}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{formatCurrency(it.unitPrice || it.price)}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{formatCurrency((it.unitPrice || it.price) * (it.quantity || 1))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '2px solid #0f172a', paddingTop: '1rem' }}>
                <div style={{ width: '240px', fontSize: '0.88rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>Subtotal:</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.subtotal)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>GST (18%):</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.tax)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>Shipping:</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{currentOrder.shipping === 0 ? 'FREE' : formatCurrency(currentOrder.shipping)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #0f172a', paddingTop: '0.5rem', fontSize: '1.05rem', fontWeight: 800 }}>
                    <span>Total Paid:</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.total)}</span>
                  </div>
                </div>
              </div>

              {/* Footer Note */}
              <div style={{ marginTop: '2rem', borderTop: '1px dashed #cbd5e1', paddingTop: '1rem', fontSize: '0.72rem', color: '#64748b', textAlign: 'center' }}>
                This is an electronically generated tax invoice from Moto DC Pitshop. Mechanical fitment guaranteed. Thank you for riding with us!
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
