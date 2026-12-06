import { useState, useEffect, useCallback } from 'react'
import {
  ShieldCheck,
  Database,
  CreditCard,
  Ticket,
  Save,
  CheckCircle,
  MessageSquare,
  RefreshCw,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { settingsApi, unwrapApiData } from '../../services/api'
import { API_ORIGIN } from '../../lib/apiOrigin.js'

const HEALTH_URL = `${API_ORIGIN}/health`

export default function AdminSettings() {
  const [loading, setLoading] = useState(true)
  const [healthData, setHealthData] = useState(null)
  const [settings, setSettings] = useState({
    storeName: 'MOTO DC',
    supportEmail: 'support@motodc.co',
    supportPhone: '',
    freeShippingThreshold: 1999,
    gstRatePercent: 18,
    bannerAnnouncement: '',
  })
  const [paymentMethods, setPaymentMethods] = useState([])
  const [coupons, setCoupons] = useState([])
  const [reviews, setReviews] = useState([])
  const [newCoupon, setNewCoupon] = useState({ code: '', discountPct: 10, minOrder: 999 })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [settingsRaw, methodsRaw, couponsRaw, reviewsRaw, healthRes] = await Promise.all([
        settingsApi.getSettings().catch(() => null),
        settingsApi.getPaymentMethods().catch(() => ({ items: [] })),
        settingsApi.getCoupons().catch(() => ({ items: [] })),
        settingsApi.getReviews().catch(() => ({ items: [] })),
        fetch(HEALTH_URL).then((r) => r.json()).catch(() => null),
      ])
      const settingsRes = unwrapApiData(settingsRaw)
      const methodsRes = unwrapApiData(methodsRaw)
      const couponsRes = unwrapApiData(couponsRaw)
      const reviewsRes = unwrapApiData(reviewsRaw)
      if (settingsRes && typeof settingsRes === 'object') {
        setSettings((prev) => ({ ...prev, ...settingsRes }))
      }
      setPaymentMethods(Array.isArray(methodsRes?.items) ? methodsRes.items : Array.isArray(methodsRes) ? methodsRes : [])
      setCoupons(Array.isArray(couponsRes?.items) ? couponsRes.items : Array.isArray(couponsRes) ? couponsRes : [])
      setReviews(Array.isArray(reviewsRes?.items) ? reviewsRes.items : Array.isArray(reviewsRes) ? reviewsRes : [])
      setHealthData(healthRes)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleSaveSettings(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const updated = unwrapApiData(await settingsApi.updateSettings({
        ...settings,
        freeShippingThreshold: Number(settings.freeShippingThreshold || 0),
        gstRatePercent: Number(settings.gstRatePercent || 0),
      }))
      if (updated) setSettings((prev) => ({ ...prev, ...updated }))
      showToast('Store settings persisted to Supabase')
    } catch (err) {
      alert(err.message || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  async function handleTogglePayment(id) {
    try {
      await settingsApi.togglePaymentMethod(id)
      showToast('Payment method updated')
      await loadAll()
    } catch (err) {
      alert(err.message || 'Failed to toggle payment method')
    }
  }

  async function handleCreateCoupon(e) {
    e.preventDefault()
    if (!newCoupon.code.trim()) return
    try {
      await settingsApi.createCoupon({
        code: newCoupon.code.trim().toUpperCase(),
        discountPct: Number(newCoupon.discountPct || 10),
        minOrder: Number(newCoupon.minOrder || 0),
      })
      setNewCoupon({ code: '', discountPct: 10, minOrder: 999 })
      showToast('Promo coupon created')
      await loadAll()
    } catch (err) {
      alert(err.message || 'Failed to create coupon')
    }
  }

  async function handleToggleCoupon(id) {
    try {
      await settingsApi.toggleCoupon(id)
      await loadAll()
    } catch (err) {
      alert(err.message || 'Failed to toggle coupon')
    }
  }

  async function handleModerateReview(id, approved) {
    try {
      await settingsApi.moderateReview(id, approved)
      showToast(approved ? 'Review approved' : 'Review hidden')
      await loadAll()
    } catch (err) {
      alert(err.message || 'Failed to moderate review')
    }
  }

  const dbStatus = healthData?.data?.db?.status || healthData?.db?.status || 'unknown'
  const apiStatus = healthData?.success ? 'ONLINE' : 'UNREACHABLE'

  return (
    <AdminLayout title="Store Settings, Security & Reviews">
      {toast && (
        <div style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 1000,
          background: '#0f172a',
          border: '1px solid var(--admin-gold)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontWeight: 600,
        }}>
          <CheckCircle size={16} color="var(--admin-gold)" />
          {toast}
        </div>
      )}

      {/* System Health Cards */}
      <div className="admin-grid-metrics" style={{ marginBottom: '1.5rem' }}>
        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Backend API</span>
            <ShieldCheck size={18} color="#00e676" />
          </div>
          <div className="admin-metric-value" style={{ color: apiStatus === 'ONLINE' ? '#00e676' : '#ff4444' }}>
            {apiStatus}
          </div>
          <div className="admin-metric-trend">JWT + Email OTP + Rate Limiting</div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Supabase PostgreSQL</span>
            <Database size={18} color="var(--admin-blue)" />
          </div>
          <div className="admin-metric-value" style={{ textTransform: 'uppercase' }}>{dbStatus}</div>
          <div className="admin-metric-trend">Prisma ORM + Row Level Security</div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-header">
            <span className="admin-metric-label">Active Gateways</span>
            <CreditCard size={18} color="var(--admin-gold)" />
          </div>
          <div className="admin-metric-value">
            {paymentMethods.filter((m) => m.enabled).length} / {paymentMethods.length || 2}
          </div>
          <div className="admin-metric-trend">Razorpay (Test Mode) & COD</div>
        </div>
      </div>

      {/* Store Settings Form */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">Storefront Configuration</div>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <form onSubmit={handleSaveSettings} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', paddingTop: '0.5rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>Store Name</label>
            <input
              type="text"
              className="admin-input"
              value={settings.storeName || ''}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>Support Email</label>
            <input
              type="email"
              className="admin-input"
              value={settings.supportEmail || ''}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>Support Phone</label>
            <input
              type="text"
              className="admin-input"
              value={settings.supportPhone || ''}
              onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>Free Shipping Threshold (₹)</label>
            <input
              type="number"
              className="admin-input"
              value={settings.freeShippingThreshold ?? 1999}
              onChange={(e) => setSettings({ ...settings, freeShippingThreshold: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>GST Rate (%)</label>
            <input
              type="number"
              className="admin-input"
              value={settings.gstRatePercent ?? 18}
              onChange={(e) => setSettings({ ...settings, gstRatePercent: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>Announcement Banner</label>
            <input
              type="text"
              className="admin-input"
              placeholder="Optional announcement text"
              value={settings.bannerAnnouncement || ''}
              onChange={(e) => setSettings({ ...settings, bannerAnnouncement: e.target.value })}
            />
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving…' : 'Save Store Settings'}
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Payment Methods */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">
              <CreditCard size={18} color="var(--admin-gold)" />
              Payment Gateways
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {paymentMethods.map((pm) => (
              <div key={pm.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, color: '#fff' }}>{pm.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>{pm.type || pm.code || 'PAYMENT'} · {pm.enabled ? 'ACTIVE' : 'DISABLED'}</div>
                </div>
                <button
                  type="button"
                  className={`admin-btn ${pm.enabled ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                  onClick={() => handleTogglePayment(pm.id)}
                >
                  {pm.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Promo Coupons */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">
              <Ticket size={18} color="var(--admin-blue)" />
              Discount Coupons
            </div>
          </div>
          <form onSubmit={handleCreateCoupon} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 90px auto', gap: 8, marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Code (e.g. MOTO10)"
              className="admin-input"
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
            />
            <input
              type="number"
              placeholder="%"
              className="admin-input"
              value={newCoupon.discountPct}
              onChange={(e) => setNewCoupon({ ...newCoupon, discountPct: e.target.value })}
            />
            <input
              type="number"
              placeholder="Min ₹"
              className="admin-input"
              value={newCoupon.minOrder}
              onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: e.target.value })}
            />
            <button type="submit" className="admin-btn admin-btn-primary" style={{ fontSize: '0.75rem' }}>Add</button>
          </form>

          <div style={{ display: 'grid', gap: 8 }}>
            {coupons.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 8, background: 'rgba(255,255,255,0.03)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.82rem' }}>
                  <strong>{c.code}</strong> · {c.discountPct}% off (Min ₹{c.minOrder || 0})
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                  onClick={() => handleToggleCoupon(c.id)}
                >
                  {c.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product Reviews Moderation */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <MessageSquare size={18} color="var(--admin-gold)" />
            Customer Product Reviews ({reviews.length})
          </div>
        </div>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Reviewer</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Moderation</th>
              </tr>
            </thead>
            <tbody>
              {reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '1.5rem' }}>
                    No customer reviews submitted yet.
                  </td>
                </tr>
              ) : (
                reviews.map((rev) => (
                  <tr key={rev.id}>
                    <td style={{ fontWeight: 700 }}>{rev.product?.name || rev.productId}</td>
                    <td>{rev.user?.name || rev.user?.email || 'Rider'}</td>
                    <td style={{ color: 'var(--admin-gold)', fontWeight: 700 }}>{rev.rating} / 5</td>
                    <td style={{ maxWidth: 280, fontSize: '0.78rem' }}>{rev.comment}</td>
                    <td>
                      <span className={`badge-status ${rev.approved ? 'active' : 'pending'}`}>
                        {rev.approved ? 'APPROVED' : 'HIDDEN'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                        onClick={() => handleModerateReview(rev.id, !rev.approved)}
                      >
                        {rev.approved ? 'Hide' : 'Approve'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}
