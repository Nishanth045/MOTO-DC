import { useState, useEffect, useCallback, useRef } from 'react'
import {
  ShieldCheck,
  Database,
  CreditCard,
  Ticket,
  Save,
  CheckCircle,
  MessageSquare,
  RefreshCw,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  AlertCircle,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { settingsApi, heroBannersApi, unwrapApiData } from '../../services/api'
import { mergeHeroSlides } from '../../data/heroSlides'
import { API_ORIGIN } from '../../lib/apiOrigin.js'

const HEALTH_URL = `${API_ORIGIN}/health`

export default function AdminSettings() {
  const [loading, setLoading] = useState(true)
  const [healthData, setHealthData] = useState(null)
  const [settings, setSettings] = useState({
    storeName: 'MOTO DC',
    supportEmail: 'support@motodc.co',
    supportPhone: '',
    freeShippingThreshold: 3000,
    taxRatePercent: 18,
    bannerAnnouncement: '',
  })
  const [paymentMethods, setPaymentMethods] = useState([])
  const [coupons, setCoupons] = useState([])
  const [reviews, setReviews] = useState([])
  const [newCoupon, setNewCoupon] = useState({ code: '', discountType: 'PERCENT', discountValue: 10 })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const [heroSlides, setHeroSlides] = useState(() => mergeHeroSlides())
  const [pendingBannerFiles, setPendingBannerFiles] = useState({})
  const [pendingBannerPreviews, setPendingBannerPreviews] = useState({})
  const [bannerSaving, setBannerSaving] = useState({})
  const [bannerErrors, setBannerErrors] = useState({})
  const [bannerSuccess, setBannerSuccess] = useState({})
  const previewUrlsRef = useRef({})

  useEffect(() => {
    const urlsMap = previewUrlsRef.current
    return () => {
      Object.values(urlsMap).forEach((u) => {
        if (u) URL.revokeObjectURL(u)
      })
    }
  }, [])

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [settingsRaw, bannersRaw, methodsRaw, couponsRaw, reviewsRaw, healthRes] = await Promise.all([
        settingsApi.getSettings().catch(() => null),
        heroBannersApi.getAdmin().catch(() => null),
        settingsApi.getPaymentMethods().catch(() => ({ items: [] })),
        settingsApi.getCoupons().catch(() => ({ items: [] })),
        settingsApi.getReviews().catch(() => ({ items: [] })),
        fetch(HEALTH_URL).then((r) => r.json()).catch(() => null),
      ])
      const settingsRes = unwrapApiData(settingsRaw)
      const bannersRes = unwrapApiData(bannersRaw)
      const methodsRes = unwrapApiData(methodsRaw)
      const couponsRes = unwrapApiData(couponsRaw)
      const reviewsRes = unwrapApiData(reviewsRaw)
      if (settingsRes && typeof settingsRes === 'object') {
        setSettings((prev) => ({ ...prev, ...settingsRes }))
      }
      if (Array.isArray(bannersRes?.slides) && bannersRes.slides.length > 0) {
        setHeroSlides(bannersRes.slides)
      }
      const methods = Array.isArray(methodsRes?.items) ? methodsRes.items : Array.isArray(methodsRes) ? methodsRes : []
      setPaymentMethods(methods.filter((method) => method.type === 'COD'))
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
        taxRatePercent: Number(settings.taxRatePercent ?? settings.gstRatePercent ?? 18),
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
        discountType: newCoupon.discountType || 'PERCENT',
        discountValue: Math.max(1, Number(newCoupon.discountValue || 10)),
      })
      setNewCoupon({ code: '', discountType: 'PERCENT', discountValue: 10 })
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

  function clearPendingBanner(slideId) {
    const oldUrl = previewUrlsRef.current[slideId]
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl)
      delete previewUrlsRef.current[slideId]
    }
    setPendingBannerFiles((prev) => {
      const next = { ...prev }
      delete next[slideId]
      return next
    })
    setPendingBannerPreviews((prev) => {
      const next = { ...prev }
      delete next[slideId]
      return next
    })
  }

  function handleBannerFileSelect(slideId, e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    setBannerErrors((prev) => ({ ...prev, [slideId]: '' }))
    setBannerSuccess((prev) => ({ ...prev, [slideId]: '' }))
    if (!file) return

    if (file.size === 0) {
      clearPendingBanner(slideId)
      setBannerErrors((prev) => ({ ...prev, [slideId]: 'Selected file is empty. Choose a valid PNG, JPEG, or WebP image.' }))
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      clearPendingBanner(slideId)
      setBannerErrors((prev) => ({ ...prev, [slideId]: 'Image must be 4 MB or smaller' }))
      return
    }

    const oldUrl = previewUrlsRef.current[slideId]
    if (oldUrl) URL.revokeObjectURL(oldUrl)
    const objectUrl = URL.createObjectURL(file)
    previewUrlsRef.current[slideId] = objectUrl

    setPendingBannerFiles((prev) => ({ ...prev, [slideId]: file }))
    setPendingBannerPreviews((prev) => ({
      ...prev,
      [slideId]: {
        url: objectUrl,
        name: file.name,
        size: file.size,
        previewFailed: false,
      },
    }))
  }

  async function handleSaveBannerSlide(slide) {
    const slideId = slide.id
    const file = pendingBannerFiles[slideId]
    if (!file) {
      setBannerErrors((prev) => ({ ...prev, [slideId]: 'Choose a replacement image before saving.' }))
      return
    }
    setBannerSaving((prev) => ({ ...prev, [slideId]: true }))
    setBannerErrors((prev) => ({ ...prev, [slideId]: '' }))
    setBannerSuccess((prev) => ({ ...prev, [slideId]: '' }))
    try {
      const uploaded = unwrapApiData(await heroBannersApi.uploadImage(file))
      if (!uploaded?.url) {
        throw new Error('Server did not return an uploaded banner image URL')
      }
      const saved = unwrapApiData(await heroBannersApi.updateSlideImage(slideId, uploaded.url))
      if (Array.isArray(saved?.slides) && saved.slides.length > 0) {
        setHeroSlides(saved.slides)
      }
      clearPendingBanner(slideId)
      const label = `${slide.title} ${slide.titleAccent}`.trim()
      setBannerSuccess((prev) => ({ ...prev, [slideId]: 'Replacement banner saved and live on homepage.' }))
      showToast(`Updated hero banner: ${label}`)
    } catch (err) {
      setBannerErrors((prev) => ({
        ...prev,
        [slideId]: err?.message || 'Failed to upload or save replacement banner image',
      }))
    } finally {
      setBannerSaving((prev) => ({ ...prev, [slideId]: false }))
    }
  }

  async function handleResetBannerSlide(slide) {
    const slideId = slide.id
    setBannerSaving((prev) => ({ ...prev, [slideId]: true }))
    setBannerErrors((prev) => ({ ...prev, [slideId]: '' }))
    setBannerSuccess((prev) => ({ ...prev, [slideId]: '' }))
    try {
      const res = unwrapApiData(await heroBannersApi.resetSlideImage(slideId))
      if (Array.isArray(res?.slides) && res.slides.length > 0) {
        setHeroSlides(res.slides)
      }
      clearPendingBanner(slideId)
      setBannerSuccess((prev) => ({ ...prev, [slideId]: 'Restored default bundled banner image.' }))
      showToast('Restored default homepage banner')
    } catch (err) {
      setBannerErrors((prev) => ({
        ...prev,
        [slideId]: err?.message || 'Failed to restore default banner image',
      }))
    } finally {
      setBannerSaving((prev) => ({ ...prev, [slideId]: false }))
    }
  }

  const dbStatus = healthData?.data?.db?.status || healthData?.db?.status || 'unknown'
  const apiStatus = healthData?.success ? 'ONLINE' : 'UNREACHABLE'

  return (
    <AdminLayout title="Store Settings, Security & Reviews">
      {toast && (
        <div className="admin-toast">
          <CheckCircle size={16} color="#4ade80" />
          {toast}
        </div>
      )}

      {/* System Health Cards */}
      <div className="admin-grid-kpi" style={{ marginBottom: '1.5rem' }}>
        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Backend API</span>
            <ShieldCheck size={18} color="var(--admin-green)" />
          </div>
          <div className="admin-kpi-value" style={{ color: apiStatus === 'ONLINE' ? 'var(--admin-green)' : 'var(--admin-red)' }}>
            {apiStatus}
          </div>
          <div className="admin-kpi-subtitle">JWT + Email OTP + Rate Limiting</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Supabase PostgreSQL</span>
            <Database size={18} color="var(--admin-navy)" />
          </div>
          <div className="admin-kpi-value" style={{ textTransform: 'uppercase' }}>{dbStatus}</div>
          <div className="admin-kpi-subtitle">Prisma ORM + Row Level Security</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span>Active Gateways</span>
            <CreditCard size={18} color="var(--admin-red)" />
          </div>
          <div className="admin-kpi-value">
            {paymentMethods.filter((m) => m.enabled).length} / {paymentMethods.length || 1}
          </div>
          <div className="admin-kpi-subtitle">{paymentMethods.filter((m) => m.enabled).map((m) => m.name).join(', ') || 'No active methods'}</div>
        </div>
      </div>

      {/* Homepage Banners (Image-Only Editor) */}
      <section className="admin-card" style={{ marginBottom: '1.5rem' }} aria-label="Homepage Banners">
        <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div className="admin-card-title">
              <ImageIcon size={18} color="var(--admin-red)" />
              Homepage Banners
            </div>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
              Replace only the background photo for each rotating hero slide (PNG, JPEG, or WebP up to 4 MB). Headlines, links, and slide order remain unchanged.
            </p>
          </div>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1rem', marginTop: '0.75rem' }}>
          {heroSlides.map((slide, idx) => {
            const pending = pendingBannerPreviews[slide.id]
            const isSavingSlide = Boolean(bannerSaving[slide.id])
            const slideError = bannerErrors[slide.id]
            const slideOk = bannerSuccess[slide.id]
            const slideHeading = `${slide.title} ${slide.titleAccent}`.trim()

            return (
              <div
                key={slide.id}
                data-banner-slide-id={slide.id}
                className="admin-subpanel"
                style={{
                  borderRadius: 10,
                  padding: '0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--admin-red)', textTransform: 'uppercase' }}>
                      Slide {idx + 1} · <span className="admin-mono">{slide.id}</span>
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--admin-navy)', marginTop: 2, fontFamily: 'var(--font-heading, Outfit, sans-serif)' }}>
                      {slideHeading}
                    </div>
                  </div>
                  <span
                    className={`badge-status ${slide.isCustom ? 'active' : 'inactive'}`}
                    style={{ flexShrink: 0, fontSize: '0.68rem' }}
                  >
                    {slide.isCustom ? 'CUSTOM' : 'DEFAULT'}
                  </span>
                </div>

                {/* Current Live Banner Image */}
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--admin-text-muted)', marginBottom: 4, fontWeight: 600 }}>
                    Current Live Image
                  </div>
                  <div style={{ position: 'relative', height: 155, borderRadius: 8, overflow: 'hidden', background: '#142D4E', border: '1px solid var(--admin-border-subtle)' }}>
                    <img
                      src={slide.image}
                      alt={`Current live banner for ${slideHeading}`}
                      data-banner-live-img={slide.id}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      onError={(e) => {
                        if (slide.defaultImage && !e.currentTarget.src.endsWith(slide.defaultImage)) {
                          e.currentTarget.src = slide.defaultImage
                        }
                      }}
                    />
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(90deg, rgba(10,16,30,0.72) 0%, rgba(10,16,30,0.15) 75%)',
                      display: 'flex',
                      alignItems: 'flex-end',
                      padding: '0.6rem 0.75rem',
                      pointerEvents: 'none',
                    }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f8fafc' }}>
                        {slide.badge}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pending Replacement Preview (shown before saving without altering live image) */}
                {pending && (
                  <div style={{
                    padding: '0.6rem',
                    borderRadius: 8,
                    background: '#FFFFFF',
                    border: '1px dashed var(--admin-navy)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--admin-navy)' }}>
                        Unsaved Replacement Preview
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--admin-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                        {pending.name} ({Math.max(1, Math.round(pending.size / 1024))} KB)
                      </span>
                    </div>
                    {!pending.previewFailed ? (
                      <img
                        src={pending.url}
                        alt={`Pending replacement preview for ${slideHeading}`}
                        data-banner-pending-img={slide.id}
                        style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6, display: 'block', border: '1px solid var(--admin-border-subtle)' }}
                        onError={() => {
                          setPendingBannerPreviews((prev) => ({
                            ...prev,
                            [slide.id]: prev[slide.id] ? { ...prev[slide.id], previewFailed: true } : prev[slide.id],
                          }))
                        }}
                      />
                    ) : (
                      <div style={{ padding: '0.75rem', fontSize: '0.75rem', color: '#991B1B', textAlign: 'center', background: '#FEF2F2', borderRadius: 6, border: '1px solid #FECACA' }}>
                        Browser could not preview this file — save or choose a PNG, JPEG, or WebP image.
                      </div>
                    )}
                  </div>
                )}

                {slideError && (
                  <div
                    role="alert"
                    data-banner-error={slide.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 6,
                      padding: '0.55rem 0.7rem',
                      borderRadius: 6,
                      background: '#FEF2F2',
                      border: '1px solid #FECACA',
                      color: '#991B1B',
                      fontSize: '0.76rem',
                      lineHeight: 1.35,
                    }}
                  >
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{slideError}</span>
                  </div>
                )}

                {slideOk && (
                  <div
                    role="status"
                    data-banner-success={slide.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '0.5rem 0.7rem',
                      borderRadius: 6,
                      background: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                      color: '#15803D',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                    }}
                  >
                    <CheckCircle size={14} style={{ flexShrink: 0 }} />
                    <span>{slideOk}</span>
                  </div>
                )}

                {/* Per-Slide Action Bar */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.25rem' }}>
                  <input
                    id={`hero-banner-input-${slide.id}`}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label={`Choose replacement image for ${slideHeading}`}
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }}
                    onChange={(e) => handleBannerFileSelect(slide.id, e)}
                  />
                  <label
                    htmlFor={`hero-banner-input-${slide.id}`}
                    className="admin-btn admin-btn-secondary"
                    style={{ fontSize: '0.75rem', padding: '6px 12px', cursor: isSavingSlide ? 'not-allowed' : 'pointer' }}
                  >
                    <Upload size={14} /> {pending ? 'Change File' : 'Choose Image'}
                  </label>

                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                    disabled={!pending || isSavingSlide}
                    onClick={() => handleSaveBannerSlide(slide)}
                    data-banner-save={slide.id}
                  >
                    <Save size={14} /> {isSavingSlide ? 'Saving…' : 'Save Image'}
                  </button>

                  {pending && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '6px 10px' }}
                      disabled={isSavingSlide}
                      onClick={() => {
                        clearPendingBanner(slide.id)
                        setBannerErrors((prev) => ({ ...prev, [slide.id]: '' }))
                      }}
                    >
                      Discard
                    </button>
                  )}

                  {slide.isCustom && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '6px 10px' }}
                      disabled={isSavingSlide}
                      onClick={() => handleResetBannerSlide(slide)}
                      data-banner-reset={slide.id}
                    >
                      <RotateCcw size={13} /> Reset Default
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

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
              value={settings.freeShippingThreshold ?? 3000}
              onChange={(e) => setSettings({ ...settings, freeShippingThreshold: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginBottom: 4 }}>GST Rate (%)</label>
            <input
              type="number"
              className="admin-input"
              value={settings.taxRatePercent ?? settings.gstRatePercent ?? 18}
              onChange={(e) => setSettings({ ...settings, taxRatePercent: e.target.value, gstRatePercent: e.target.value })}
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Payment Methods */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">
              <CreditCard size={18} color="var(--admin-red)" />
              Payment Gateways
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {paymentMethods.map((pm) => (
              <div key={pm.id} className="admin-subpanel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{pm.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>{pm.type || pm.code || 'PAYMENT'} · {pm.enabled ? 'ACTIVE' : 'DISABLED'}</div>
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
              <Ticket size={18} color="var(--admin-navy)" />
              Discount Coupons
            </div>
          </div>
          <form onSubmit={handleCreateCoupon} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(85px, 1fr))', gap: 8, marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Code (e.g. MOTO10)"
              className="admin-input"
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
            />
            <select
              className="admin-select"
              value={newCoupon.discountType}
              onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })}
            >
              <option value="PERCENT">% Off</option>
              <option value="FIXED">Flat ₹</option>
            </select>
            <input
              type="number"
              placeholder={newCoupon.discountType === 'FIXED' ? 'Amount ₹' : 'Percent %'}
              className="admin-input"
              value={newCoupon.discountValue}
              onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })}
            />
            <button type="submit" className="admin-btn admin-btn-primary" style={{ fontSize: '0.75rem' }}>Add</button>
          </form>

          <div style={{ display: 'grid', gap: 8 }}>
            {coupons.map((c) => (
              <div key={c.id} className="admin-subpanel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 8 }}>
                <div style={{ fontSize: '0.82rem' }}>
                  <strong className="admin-mono" style={{ color: 'var(--admin-navy)' }}>{c.code}</strong> · {c.discountType === 'FIXED' ? `₹${c.discountValue} off` : `${c.discountValue ?? c.discountPct}% off`}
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
            <MessageSquare size={18} color="var(--admin-red)" />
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
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '1.5rem' }}>
                    No customer reviews submitted yet.
                  </td>
                </tr>
              ) : (
                reviews.map((rev) => (
                  <tr key={rev.id}>
                    <td style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{rev.product?.name || rev.productId}</td>
                    <td>{rev.user?.name || rev.user?.email || 'Rider'}</td>
                    <td style={{ color: 'var(--admin-navy)', fontWeight: 700 }}>{rev.rating} / 5</td>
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
