/**
 * OrderTracking.jsx — Customer Order Tracking, History & Tax Invoice Portal
 * Route: /orders or /orders/track?order=MDC...
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  Search,
  Truck,
  Clock,
  Package,
  FileText,
  Printer,
  X,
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
import { trackOrder, getMyOrders, cancelOrder } from '../lib/api.js'
import '../order-tracking.css'

function buildOrderTimeline(order) {
  if (!order) return []
  const status = String(order.status || 'PAYMENT_PENDING').toUpperCase()
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : []
  const findTs = (s) => history.find((h) => String(h.status).toUpperCase() === s)?.timestamp

  if (status === 'CANCELLED' || status === 'REFUNDED') {
    return [
      { title: 'Order Placed', subtitle: findTs('PAYMENT_PENDING') ? new Date(findTs('PAYMENT_PENDING')).toLocaleDateString('en-IN') : 'Created', done: true, active: false },
      { title: status === 'REFUNDED' ? 'Refunded' : 'Cancelled', subtitle: findTs(status) ? new Date(findTs(status)).toLocaleDateString('en-IN') : 'Closed', done: true, active: true },
    ]
  }

  const steps = [
    { key: 'PAYMENT_PENDING', title: 'Order Placed', subtitle: 'Awaiting payment / confirmation' },
    { key: 'PAID_OR_CONFIRMED', title: 'Confirmed', subtitle: order.payment?.method === 'COD' ? 'Cash on Delivery' : 'Payment Verified' },
    { key: 'PROCESSING', title: 'Inspection & Packing', subtitle: 'Quality check at depot' },
    { key: 'SHIPPED', title: 'Dispatched', subtitle: order.carrier ? `Via ${order.carrier}` : 'In transit' },
    { key: 'DELIVERED', title: 'Delivered', subtitle: 'Handed to recipient' },
  ]

  const rankMap = {
    PAYMENT_PENDING: 0,
    PAID: 1,
    CONFIRMED: 1,
    PROCESSING: 2,
    SHIPPED: 3,
    DELIVERED: 4,
  }
  const rank = rankMap[status] ?? 0
  return steps.map((step, idx) => ({
    title: step.title,
    subtitle: step.subtitle,
    done: idx <= rank,
    active: idx === rank,
  }))
}

export default function OrderTracking() {
  const { orderNumber: routeOrderNumber } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialOrderQuery = routeOrderNumber || searchParams.get('order') || ''

  const [searchInput, setSearchInput] = useState(initialOrderQuery)
  const [activeTab, setActiveTab] = useState(initialOrderQuery ? 'track' : 'my-orders')
  const [currentOrder, setCurrentOrder] = useState(null)
  const [myOrdersList, setMyOrdersList] = useState([])
  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [error, setError] = useState('')
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const [hasToken, setHasToken] = useState(() => Boolean(localStorage.getItem('moto-dc-access-token')))

  const lookupSequence = useRef(0)
  const historySequence = useRef(0)
  const handleLookup = useCallback(async (orderRef) => {
    const query = String(orderRef || '').trim()
    if (!query || !localStorage.getItem('moto-dc-access-token')) return

    const sequence = ++lookupSequence.current
    setLoading(true)
    setError('')
    try {
      const res = await trackOrder(query)
      if (sequence !== lookupSequence.current) return
      const order = res?.id ? res : res?.data
      if (order) {
        setCurrentOrder(order)
        setActiveTab('track')
      } else {
        setError(`No dispatch record found for "${query}".`)
      }
    } catch (err) {
      if (sequence !== lookupSequence.current) return
      setCurrentOrder(null)
      setError(
        err?.status === 401
          ? 'Please sign in with the account that placed this order to view its tracking details and invoice.'
          : err?.message || `No order found for "${query}".`
      )
    } finally {
      if (sequence === lookupSequence.current) setLoading(false)
    }
  }, [])

  const loadMyOrders = useCallback(async () => {
    if (!localStorage.getItem('moto-dc-access-token')) {
      setMyOrdersList([])
      setHistoryError('')
      return
    }
    const sequence = ++historySequence.current
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const res = await getMyOrders()
      if (sequence !== historySequence.current) return
      if (Array.isArray(res?.items)) setMyOrdersList(res.items)
      else if (Array.isArray(res?.data?.items)) setMyOrdersList(res.data.items)
      else if (Array.isArray(res?.data)) setMyOrdersList(res.data)
      else if (Array.isArray(res)) setMyOrdersList(res)
      else setMyOrdersList([])
    } catch (err) {
      if (sequence === historySequence.current) setHistoryError(err?.message || 'Could not load your order history')
    } finally {
      if (sequence === historySequence.current) setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (hasToken) loadMyOrders()
  }, [hasToken, loadMyOrders])

  useEffect(() => {
    if (!hasToken) return
    setSearchInput(initialOrderQuery)
    setCurrentOrder(null)
    setInvoiceModalOpen(false)
    setError('')
    if (!initialOrderQuery.trim()) {
      setLoading(false)
      setActiveTab('my-orders')
      return
    }
    setActiveTab('track')
    handleLookup(initialOrderQuery)
  }, [hasToken, initialOrderQuery, handleLookup])

  useEffect(() => {
    const syncAuth = () => {
      const authed = Boolean(localStorage.getItem('moto-dc-access-token'))
      setHasToken(authed)
      if (!authed) {
        lookupSequence.current++
        historySequence.current++
        setLoading(false)
        setHistoryLoading(false)
        setMyOrdersList([])
        setCurrentOrder(null)
        setInvoiceModalOpen(false)
        setSearchInput('')
        setActiveTab('my-orders')
        setError('')
        setHistoryError('')
        if (searchParams.get('order') || routeOrderNumber) {
          navigate('/orders', { replace: true })
        }
      }
    }
    const syncOrderUpdated = (evt) => {
      const updated = evt?.detail
      if (updated?.id) {
        setCurrentOrder((prev) => (prev && prev.id === updated.id ? updated : prev))
      }
      loadMyOrders()
    }
    window.addEventListener('motodc:auth-changed', syncAuth)
    window.addEventListener('motodc:order-updated', syncOrderUpdated)
    return () => {
      window.removeEventListener('motodc:auth-changed', syncAuth)
      window.removeEventListener('motodc:order-updated', syncOrderUpdated)
    }
  }, [loadMyOrders, navigate, searchParams, routeOrderNumber])

  function showOrder(ref) {
    const query = String(ref || '').trim()
    if (!query) return
    setActiveTab('track')
    if (query === initialOrderQuery) return handleLookup(query)
    setCurrentOrder(null)
    navigate('/orders?order=' + encodeURIComponent(query), { replace: true })
  }

  function handleFormSubmit(e) {
    e.preventDefault()
    showOrder(searchInput)
  }

  function handleSelectFromHistory(order) {
    const ref = order.number || order.id
    setSearchInput(ref)
    showOrder(ref)
  }

  async function handleCancelPendingOrder() {
    if (!currentOrder?.id) return
    if (!window.confirm(`Cancel order ${currentOrder.number} and release reserved stock?`)) return
    setCancelling(true)
    try {
      const updated = await cancelOrder(currentOrder.id)
      const next = updated?.id ? updated : updated?.data || currentOrder
      setCurrentOrder(next)
      await loadMyOrders()
    } catch (err) {
      setError(err?.message || 'Could not cancel order')
    } finally {
      setCancelling(false)
    }
  }

  function getStatusBadge(status) {
    const s = String(status || '').toUpperCase()
    if (s === 'PAID' || s === 'DELIVERED') {
      return <span className="order-status-pill status-paid">{s === 'PAID' ? 'Payment Verified' : 'Delivered'}</span>
    }
    if (s === 'CONFIRMED' || s === 'PROCESSING' || s === 'SHIPPED') {
      return <span className="order-status-pill status-processing">{s}</span>
    }
    return <span className="order-status-pill status-pending">{s || 'PAYMENT_PENDING'}</span>
  }

  function formatCurrency(val) {
    return `₹${Number(val ?? 0).toLocaleString('en-IN')}`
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

  function getPaymentMeta(order) {
    const method = order?.payment?.method || order?.payment?.provider || 'Pending Checkout'
    const status =
      order?.payment?.status ||
      (order?.status === 'PAID' ? 'CAPTURED' : order?.status === 'CANCELLED' ? 'CANCELLED' : 'PENDING')
    return { method, status }
  }

  const timelineSteps = buildOrderTimeline(currentOrder)
  const paymentMeta = getPaymentMeta(currentOrder)

  return (
    <div className="order-tracking-page">
      <div className="tracking-header-hero">
        <div className="tracking-badge">
          <ShieldCheck size={14} /> Moto DC Order Logistics
        </div>
        <h1 className="tracking-title">Track Your Orders</h1>
        <p className="tracking-subtitle">
          Saved order tracking, dispatch details, and official itemized invoices.
        </p>
      </div>

      {hasToken && <div className="tracking-tabs">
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
            if (hasToken) loadMyOrders()
          }}
        >
          <Package size={15} /> My Orders ({myOrdersList.length})
        </button>
      </div>}

      {hasToken && activeTab === 'track' && (
        <div className="tracking-search-card">
          <form className="tracking-search-form" onSubmit={handleFormSubmit}>
            <div className="tracking-input-wrapper">
              <Search size={18} className="tracking-search-icon" />
              <input
                type="text"
                className="tracking-search-input"
                required
                aria-label="Order number"
                placeholder="Enter your Order # (e.g. MDC8A92F104)"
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
                  Track Order <ArrowRight size={16} />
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

      {hasToken && activeTab === 'track' && currentOrder && (
        <div className="order-detail-card">
          <div className="order-detail-header">
            <div>
              <p className="order-ref-label">Order Reference</p>
              <div className="order-ref-num">
                {currentOrder.number || currentOrder.id}
                {getStatusBadge(currentOrder.status)}
              </div>
            </div>

            <div className="order-header-date">
              <p className="order-ref-label">Booking Timestamp</p>
              <span style={{ fontSize: '0.9rem', color: '#cbd5e1' }}>
                {formatDate(currentOrder.createdAt)}
              </span>
            </div>
          </div>

          <div className="tracking-stepper-wrap">
            <div className="stepper-progress-bar">
              {timelineSteps.map((step, idx) => (
                <div
                  key={step.title || idx}
                  className={`stepper-step ${step.done ? 'done' : ''} ${step.active ? 'active' : ''}`}
                >
                  <div className="stepper-node">{step.done ? '✓' : idx + 1}</div>
                  <div>
                    <div className="stepper-title">{step.title}</div>
                    <div className="stepper-subtitle">{step.subtitle}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: '#f1f5f9', padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <Truck size={20} color="#142D4E" />
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Courier Partner & Tracking</span>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
                  {currentOrder.carrier || 'Standard Courier Dispatch'} &bull;{' '}
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {currentOrder.trackingNumber ? `AWB: ${currentOrder.trackingNumber}` : 'Tracking ID pending dispatch'}
                  </span>
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <Clock size={18} color="#64748b" />
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Last Updated</span>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem', color: '#142D4E' }}>
                  {formatDate(currentOrder.updatedAt || currentOrder.createdAt)}
                </p>
              </div>
            </div>
          </div>

          <div className="order-detail-grid">
            <div>
              <h3 style={{ margin: '0 0 1.2rem', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                Order Items ({currentOrder.items?.length || 0})
              </h3>

              <div className="order-items-list">
                {(currentOrder.items || []).map((item, index) => {
                  const pName = item.name || item.product?.name || 'Motorcycle Part'
                  const pBrand = item.brand || item.product?.brand || 'Moto DC'
                  const unitPrice = Number(item.unitPrice ?? item.price ?? 0)
                  const qty = Number(item.quantity ?? 1)
                  const pImg = item.image || item.product?.image || item.product?.images?.[0]?.url || '/images/categories/accessories.webp'
                  return (
                    <div key={item.id || `${pName}-${index}`} className="order-item-row">
                      <img src={pImg} alt={pName} className="order-item-img" />
                      <div className="order-item-details">
                        <p className="order-item-brand">{pBrand}</p>
                        <h4 className="order-item-title">
                          {pName}
                          {(item.variantLabel || item.variant?.label) && (
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginLeft: '0.45rem' }}>
                              ({item.variantLabel || item.variant?.label})
                            </span>
                          )}
                        </h4>
                        <span className="order-item-qty">
                          {formatCurrency(unitPrice)} × <strong>{qty}</strong>
                        </span>
                      </div>
                      <div className="order-item-price">{formatCurrency(unitPrice * qty)}</div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="order-summary-box">
                <div>
                  <h4 className="summary-heading">Order Summary</h4>
                  <div className="summary-row">
                    <span>Parts Subtotal</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.subtotal)}</strong>
                  </div>
                  {Number(currentOrder.discount ?? 0) > 0 && (
                    <div className="summary-row" style={{ color: '#15803d' }}>
                      <span>Discount {currentOrder.couponCode ? `(${currentOrder.couponCode})` : ''}</span>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>-{formatCurrency(currentOrder.discount)}</strong>
                    </div>
                  )}
                  <div className="summary-row">
                    <span>GST Tax</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.tax)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Shipping</span>
                    <strong style={{ fontFamily: 'var(--font-mono)', color: Number(currentOrder.shipping ?? 0) === 0 ? '#15803d' : '#0f172a' }}>
                      {Number(currentOrder.shipping ?? 0) === 0 ? 'FREE' : formatCurrency(currentOrder.shipping)}
                    </strong>
                  </div>
                  <div className="summary-row total">
                    <span>Order Total</span>
                    <strong className="summary-total-val">{formatCurrency(currentOrder.total)}</strong>
                  </div>
                </div>

                <div>
                  <h4 className="summary-heading">Delivery Destination</h4>
                  <p style={{ margin: '0 0 0.3rem', fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                    {currentOrder.shippingName || 'Recipient not specified'}
                  </p>
                  <p style={{ margin: '0 0 0.3rem', color: '#475569', fontSize: '0.84rem', lineHeight: 1.4 }}>
                    {[currentOrder.shippingAddressLine1, currentOrder.shippingAddressLine2].filter(Boolean).join(', ') || 'No street address recorded'}
                    {(currentOrder.shippingCity || currentOrder.shippingState || currentOrder.shippingPostalCode) && (
                      <>
                        <br />
                        {[currentOrder.shippingCity, currentOrder.shippingState, currentOrder.shippingPostalCode].filter(Boolean).join(', ')}
                      </>
                    )}
                  </p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}>
                    Phone: {currentOrder.shippingPhone || 'Not provided'}
                  </p>
                </div>

                <div>
                  <h4 className="summary-heading">Payment Details</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#0f172a', fontSize: '0.88rem' }}>
                    {paymentMeta.method === 'UPI' ? <QrCode size={18} color="#142D4E" /> :
                      paymentMeta.method === 'CARD' ? <CreditCard size={18} color="#142D4E" /> :
                        paymentMeta.method === 'COD' ? <Banknote size={18} color="#15803d" /> :
                          <Landmark size={18} color="#142D4E" />}
                    <span>
                      {paymentMeta.method} &bull; <strong>{paymentMeta.status}</strong>
                    </span>
                  </div>
                  {currentOrder.payment?.providerPaymentId && (
                    <p style={{ margin: '0.35rem 0 0', fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                      Ref: {currentOrder.payment.providerPaymentId}
                    </p>
                  )}
                </div>

                <div className="invoice-actions">
                  <button
                    type="button"
                    className="invoice-btn"
                    onClick={() => setInvoiceModalOpen(true)}
                  >
                    <FileText size={15} /> Print Invoice
                  </button>
                  {currentOrder.status === 'PAYMENT_PENDING' && (
                    <button
                      type="button"
                      className="invoice-btn"
                      onClick={() => window.dispatchEvent(new CustomEvent('motodc:open-payment', { detail: currentOrder }))}
                    >
                      <CreditCard size={15} /> Complete Payment
                    </button>
                  )}
                  {['PAYMENT_PENDING', 'CONFIRMED'].includes(currentOrder.status) ? (
                    <button
                      type="button"
                      className="invoice-btn secondary"
                      onClick={handleCancelPendingOrder}
                      disabled={cancelling}
                    >
                      {cancelling ? 'Cancelling…' : 'Cancel Order'}
                    </button>
                  ) : (
                    <a
                      href={`https://wa.me/918667330747?text=Hi%20Moto%20DC,%20I%20have%20an%20inquiry%20regarding%20Order%20${encodeURIComponent(currentOrder.number || '')}.`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="invoice-btn secondary"
                      style={{ textDecoration: 'none' }}
                    >
                      <MessageSquare size={15} color="#25D366" /> Support
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(!hasToken || activeTab === 'my-orders') && (
        <div>
          {!hasToken ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <ShieldCheck size={44} style={{ color: '#142D4E', margin: '0 auto 1rem', display: 'block' }} />
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 0.5rem', color: '#0f172a' }}>Sign In to View Your Orders</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                Sign in with the account you used at checkout to track an order or view its invoice.
              </p>
              <button type="button" className="tracking-search-btn" style={{ margin: '0 auto' }} onClick={() => window.dispatchEvent(new CustomEvent('motodc:open-auth', { detail: 'login' }))}>
                Sign In to View Orders
              </button>
            </div>
          ) : historyLoading ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#64748b' }}>
              <RotateCcw size={32} className="spin-animate" style={{ margin: '0 auto 1rem', display: 'block' }} />
              <p>Loading your order history…</p>
            </div>
          ) : historyError ? (
            <div style={{ textAlign: 'center', padding: '2rem', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', color: '#b91c1c' }}>
              {historyError}
            </div>
          ) : myOrdersList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1.5rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <Package size={48} style={{ opacity: 0.3, margin: '0 auto 1rem', display: 'block' }} />
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 0.5rem', color: '#0f172a' }}>No orders placed yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                Once you place an order, you can track its dispatch status and print your tax invoice here.
              </p>
              <button
                type="button"
                className="tracking-search-btn"
                style={{ margin: '0 auto' }}
                onClick={() => navigate('/')}
              >
                Browse Parts
              </button>
            </div>
          ) : (
            <div className="history-cards-list">
              {myOrdersList.map((ord) => {
                const ref = ord.number || ord.id
                const itemsCount = ord.items?.length || 0
                const firstItem = ord.items?.[0]
                const firstBaseName = firstItem?.product?.name || firstItem?.name || 'Order items'
                const firstVariant = firstItem?.variantLabel || firstItem?.variant?.label
                const firstItemName = firstVariant ? `${firstBaseName} (${firstVariant})` : firstBaseName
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
                          <div className="history-order-date">{formatDate(ord.createdAt)}</div>
                        </div>
                        {getStatusBadge(ord.status)}
                      </div>

                      <p className="history-items-summary">
                        <strong>{itemsCount} {itemsCount === 1 ? 'part' : 'parts'}</strong> &bull; {firstItemName}
                        {itemsCount > 1 ? ` + ${itemsCount - 1} more` : ''}
                      </p>
                    </div>

                    <div className="history-card-footer">
                      <span className="history-card-total">{formatCurrency(ord.total)}</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#D62828', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        Track & Invoice <ChevronRight size={15} />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {hasToken && invoiceModalOpen && currentOrder && (
        <div className="invoice-print-modal-backdrop" onClick={() => setInvoiceModalOpen(false)}>
          <div className="invoice-print-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
              <button type="button" className="invoice-btn" style={{ flex: 'none' }} onClick={() => window.print()}>
                <Printer size={15} /> Print / Save as PDF
              </button>
              <button type="button" className="icon-button" onClick={() => setInvoiceModalOpen(false)} aria-label="Close invoice">
                <X size={20} />
              </button>
            </div>

            <div className="invoice-document-frame">
              <div className="invoice-doc-header">
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.5rem', fontFamily: 'var(--font-heading)', letterSpacing: '0.04em' }}>
                    MOTO <span style={{ color: '#D62828' }}>DC</span> PITSHOP
                  </h2>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.78rem', color: '#475569' }}>
                    Genuine Motorcycle Spare Parts & Accessories
                  </p>
                </div>
                <div className="invoice-doc-meta">
                  <div style={{ background: '#0f172a', color: '#ffffff', padding: '0.3rem 0.8rem', fontWeight: 800, fontSize: '0.75rem', letterSpacing: '0.1em', display: 'inline-block', marginBottom: '0.5rem' }}>
                    TAX INVOICE
                  </div>
                  <p style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 700 }}>
                    INV: {currentOrder.number || currentOrder.id}
                  </p>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                    Date: {formatDate(currentOrder.createdAt)}
                  </p>
                </div>
              </div>

              <div className="invoice-parties-grid">
                <div>
                  <strong style={{ textTransform: 'uppercase', fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '0.3rem' }}>Billed & Shipped To:</strong>
                  <strong>{currentOrder.shippingName || 'Customer'}</strong><br />
                  {[currentOrder.shippingAddressLine1, currentOrder.shippingAddressLine2].filter(Boolean).join(', ') || '—'}<br />
                  {[currentOrder.shippingCity, currentOrder.shippingState, currentOrder.shippingPostalCode].filter(Boolean).join(', ')}<br />
                  Phone: {currentOrder.shippingPhone || 'Not provided'}
                </div>
                <div className="invoice-party-right">
                  <strong style={{ textTransform: 'uppercase', fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '0.3rem' }}>Order & Payment Status:</strong>
                  <span style={{ color: '#142D4E', fontWeight: 800, fontSize: '0.95rem' }}>
                    {currentOrder.status} ({paymentMeta.status})
                  </span><br />
                  Method: {paymentMeta.method}<br />
                  {currentOrder.trackingNumber && <>AWB: {currentOrder.trackingNumber}<br /></>}
                  {currentOrder.payment?.providerPaymentId && <>Ref: {currentOrder.payment.providerPaymentId}</>}
                </div>
              </div>

              <div className="invoice-table-scroll">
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
                    {(currentOrder.items || []).map((it, idx) => {
                      const unitPrice = Number(it.unitPrice ?? it.price ?? 0)
                      const qty = Number(it.quantity ?? 1)
                      return (
                        <tr key={it.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.6rem' }}>
                            <strong>
                              {it.name || it.product?.name || 'Motorcycle Part'}
                              {(it.variantLabel || it.variant?.label) ? ` (${it.variantLabel || it.variant?.label})` : ''}
                            </strong>
                            <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b' }}>
                              {it.brand || it.product?.brand || 'Moto DC'}
                            </span>
                          </td>
                          <td style={{ padding: '0.6rem', textAlign: 'center' }}>{qty}</td>
                          <td style={{ padding: '0.6rem', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{formatCurrency(unitPrice)}</td>
                          <td style={{ padding: '0.6rem', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{formatCurrency(unitPrice * qty)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '2px solid #0f172a', paddingTop: '1rem' }}>
                <div style={{ width: '240px', maxWidth: '100%', fontSize: '0.88rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>Subtotal:</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.subtotal)}</strong>
                  </div>
                  {Number(currentOrder.discount ?? 0) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: '#15803d' }}>
                      <span>Discount:</span>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>-{formatCurrency(currentOrder.discount)}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>Tax:</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.tax)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span>Shipping:</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      {Number(currentOrder.shipping ?? 0) === 0 ? 'FREE' : formatCurrency(currentOrder.shipping)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #0f172a', paddingTop: '0.5rem', fontSize: '1.05rem', fontWeight: 800 }}>
                    <span>Total:</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(currentOrder.total)}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '2rem', borderTop: '1px dashed #cbd5e1', paddingTop: '1rem', fontSize: '0.72rem', color: '#64748b', textAlign: 'center' }}>
                Electronically generated invoice from Moto DC Pitshop. All figures reflect the saved order record.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
