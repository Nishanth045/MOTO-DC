import { useState } from 'react'
import { X, AlertCircle, Check, Upload, Plus, Trash2 } from 'lucide-react'
import { productsApi, unwrapApiData } from '../../services/api.js'
import { partCategories } from '../../data/bikeData.js'

const sampleImagePresets = [
  { label: 'Helmets', url: '/images/categories/helmets.webp' },
  { label: 'Tyres', url: '/images/categories/tyres.webp' },
  { label: 'Lighting', url: '/images/categories/lighting.webp' },
  { label: 'Engine Parts', url: '/images/categories/engine-parts.webp' },
  { label: 'Air Filters', url: '/images/categories/air-filters.webp' },
  { label: 'Oil Filters', url: '/images/categories/oil-filters.webp' },
  { label: 'Brake Pads', url: '/images/categories/brake-pads.webp' },
  { label: 'Exhaust', url: '/images/categories/exhaust.webp' },
]

export default function AdminProductForm({ product, categories, onClose, onSaved }) {
  const isEditing = Boolean(product)
  const categoryOptions = Array.isArray(categories) && categories.length > 0 ? categories : partCategories
  const initialAttrs = product?.attributes && typeof product.attributes === 'object' ? product.attributes : {}

  const [name, setName] = useState(product?.name || '')
  const [sku, setSku] = useState(product?.sku || '')
  const [categorySlug, setCategorySlug] = useState(product?.category || (categoryOptions[0]?.slug || 'helmets'))
  const [brand, setBrand] = useState(product?.brand || 'Moto DC Pitshop')
  const [description, setDescription] = useState(product?.description || '')
  const [price, setPrice] = useState(product?.price ?? '')
  const [stock, setStock] = useState(product?.stock ?? 0)
  const [status, setStatus] = useState(product?.status || 'ACTIVE')
  const [fitmentType, setFitmentType] = useState(product?.fitmentType || 'VEHICLE_SPECIFIC')
  const [selectedImage, setSelectedImage] = useState(product?.image || '/images/categories/air-filters.webp')

  // Category-specific attributes
  const [helmetSize, setHelmetSize] = useState(initialAttrs.helmetSize || '')
  const [helmetType, setHelmetType] = useState(initialAttrs.helmetType || '')
  const [tyreSize, setTyreSize] = useState(initialAttrs.tyreSize || '')
  const [tyrePosition, setTyrePosition] = useState(initialAttrs.tyrePosition || '')
  const [tubeType, setTubeType] = useState(initialAttrs.tubeType || '')
  const [lightType, setLightType] = useState(initialAttrs.lightType || '')
  const [partType, setPartType] = useState(initialAttrs.partType || '')
  const [variants, setVariants] = useState(() =>
    Array.isArray(product?.variants)
      ? product.variants.map((v) => ({
          id: v.id || '',
          optionName: v.optionName || (product?.category === 'tyres' ? 'Tyre Size' : 'Size'),
          label: v.label || '',
          sku: v.sku || '',
          price: v.price ?? '',
          stock: v.stock ?? 0,
          status: v.status || 'ACTIVE',
          attributes: v.attributes || {},
        }))
      : []
  )

  const addVariantRow = () => {
    const defaultOptionName =
      categorySlug === 'helmets'
        ? 'Size'
        : categorySlug === 'tyres'
          ? 'Tyre Size'
          : 'Option'
    setVariants((prev) => [
      ...prev,
      {
        id: '',
        optionName: defaultOptionName,
        label: '',
        sku: '',
        price: price || 0,
        stock: 0,
        status: 'ACTIVE',
        attributes: {},
      },
    ])
  }

  const updateVariantField = (idx, field, value) => {
    setVariants((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    )
  }

  const removeVariantRow = (idx) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx))
  }

  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleImageFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be 4 MB or smaller')
      return
    }
    try {
      setUploading(true)
      const uploaded = unwrapApiData(await productsApi.uploadImage(file))
      if (uploaded?.url) {
        setSelectedImage(uploaded.url)
      } else {
        throw new Error('Server did not return uploaded image URL')
      }
    } catch (err) {
      setError(err.message || 'Image upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!name.trim()) return setError('Product name is required')
    const cleanedVariants = variants
      .filter((v) => String(v.label || '').trim())
      .map((v, idx) => {
        const lbl = String(v.label).trim()
        const vAttrs = { ...(v.attributes || {}) }
        if (categorySlug === 'helmets') vAttrs.helmetSize = lbl.toUpperCase()
        else if (categorySlug === 'tyres' && /\d{2,3}\/\d{2,3}/.test(lbl)) vAttrs.tyreSize = lbl
        return {
          ...(v.id ? { id: v.id } : {}),
          optionName: String(v.optionName || 'Option').trim(),
          label: lbl,
          sku: String(v.sku || '').trim() || undefined,
          price: Math.max(0, parseInt(v.price, 10) || 0),
          stock: Math.max(0, parseInt(v.stock, 10) || 0),
          status: v.status || 'ACTIVE',
          isDefault: idx === 0,
          attributes: vAttrs,
        }
      })

    if (variants.length > 0 && cleanedVariants.length === 0) {
      return setError('Each added variant row must have an option label (e.g. M or 90/90-17)')
    }

    const numPrice = cleanedVariants.length > 0
      ? Math.min(...cleanedVariants.map((v) => v.price))
      : parseInt(price, 10)
    if (isNaN(numPrice) || numPrice < 0) return setError('Valid non-negative integer price is required')
    const numStock = cleanedVariants.length > 0
      ? cleanedVariants.filter((v) => v.status === 'ACTIVE').reduce((sum, v) => sum + v.stock, 0)
      : parseInt(stock, 10)
    if (isNaN(numStock) || numStock < 0) return setError('Valid non-negative stock is required')

    const attributes = {}
    if (categorySlug === 'helmets') {
      if (helmetSize) attributes.helmetSize = helmetSize
      if (helmetType) attributes.helmetType = helmetType
      if (cleanedVariants.length > 0) {
        attributes.sizes = cleanedVariants.map((v) => v.label.toUpperCase())
      }
    } else if (categorySlug === 'tyres') {
      if (tyreSize.trim()) attributes.tyreSize = tyreSize.trim()
      if (tyrePosition) attributes.tyrePosition = tyrePosition
      if (tubeType) attributes.tubeType = tubeType
    } else if (categorySlug === 'lighting') {
      if (lightType) attributes.lightType = lightType
    } else if (categorySlug === 'engine-parts') {
      if (partType) attributes.partType = partType
    }

    try {
      setLoading(true)
      const payload = {
        name: name.trim(),
        sku: sku.trim() || undefined,
        category: categorySlug,
        brand: brand.trim(),
        description: description.trim(),
        price: numPrice,
        stock: numStock,
        status,
        fitmentType,
        image: selectedImage.trim() || undefined,
        attributes,
        variants: cleanedVariants,
      }

      if (isEditing) {
        await productsApi.update(product.id, payload)
      } else {
        await productsApi.create(payload)
      }
      onSaved()
    } catch (err) {
      setError(err.message || 'Failed to save product')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)',
      zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
    }}>
      <div className="admin-card" style={{ width: 'min(660px, 100%)', maxHeight: '92vh', overflowY: 'auto', margin: 0, position: 'relative' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">{isEditing ? `Edit Product: ${product.name}` : 'Create New Product'}</div>
          <button type="button" className="icon-button" onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div style={{ padding: '0.75rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 6, color: '#ef4444', marginBottom: '1rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Product Name *</label>
              <input type="text" className="admin-input" style={{ width: '100%' }} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>SKU (optional)</label>
              <input type="text" className="admin-input" style={{ width: '100%' }} value={sku} onChange={(e) => setSku(e.target.value)} placeholder="MDC-BP-01" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Category *</label>
              <select
                className="admin-select"
                style={{ width: '100%' }}
                value={categorySlug}
                onChange={(e) => {
                  const next = e.target.value
                  setCategorySlug(next)
                  if ((next === 'helmets' || next === 'tyres') && !isEditing) {
                    setFitmentType('UNIVERSAL')
                  }
                }}
              >
                {categoryOptions.map((c) => (
                  <option key={c.id || c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Brand *</label>
              <input type="text" className="admin-input" style={{ width: '100%' }} value={brand} onChange={(e) => setBrand(e.target.value)} required />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Price (₹ INR) *</label>
              <input type="number" min="0" className="admin-input" style={{ width: '100%' }} value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Stock *</label>
              <input type="number" min="0" className="admin-input" style={{ width: '100%' }} value={stock} onChange={(e) => setStock(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Status</label>
              <select className="admin-select" style={{ width: '100%' }} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Fitment Type</label>
              <select className="admin-select" style={{ width: '100%' }} value={fitmentType} onChange={(e) => setFitmentType(e.target.value)}>
                <option value="VEHICLE_SPECIFIC">Vehicle Specific</option>
                <option value="UNIVERSAL">Universal</option>
                <option value="MULTI_VEHICLE">Multi-Vehicle</option>
              </select>
            </div>
          </div>

          {/* Category-Specific Attribute Inputs */}
          {categorySlug === 'helmets' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--admin-border-subtle)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Helmet Size</label>
                <select className="admin-select" style={{ width: '100%' }} value={helmetSize} onChange={(e) => setHelmetSize(e.target.value)}>
                  <option value="">Select Size</option>
                  {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Helmet Type</label>
                <select className="admin-select" style={{ width: '100%' }} value={helmetType} onChange={(e) => setHelmetType(e.target.value)}>
                  <option value="">Select Type</option>
                  {['Full Face', 'Modular', 'Open Face', 'Off-Road / ADV', 'Half Face'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
          )}

          {categorySlug === 'tyres' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--admin-border-subtle)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Tyre Size</label>
                <input type="text" className="admin-input" style={{ width: '100%' }} value={tyreSize} onChange={(e) => setTyreSize(e.target.value)} placeholder="90/90-17" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Position</label>
                <select className="admin-select" style={{ width: '100%' }} value={tyrePosition} onChange={(e) => setTyrePosition(e.target.value)}>
                  <option value="">Select Position</option>
                  {['Front', 'Rear', 'Front & Rear Set'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Tube Type</label>
                <select className="admin-select" style={{ width: '100%' }} value={tubeType} onChange={(e) => setTubeType(e.target.value)}>
                  <option value="">Select Tube Type</option>
                  {['Tubeless', 'Tube Type'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
          )}

          {categorySlug === 'lighting' && (
            <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--admin-border-subtle)' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Light Type</label>
              <select className="admin-select" style={{ width: '100%' }} value={lightType} onChange={(e) => setLightType(e.target.value)}>
                <option value="">Select Light Type</option>
                {['Headlamp / LED Bulb', 'Fog Light / Aux', 'Turn Indicator', 'Tail Lamp', 'DRL / Accent'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}

          {categorySlug === 'engine-parts' && (
            <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--admin-border-subtle)' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Engine Part Type</label>
              <select className="admin-select" style={{ width: '100%' }} value={partType} onChange={(e) => setPartType(e.target.value)}>
                <option value="">Select Part Type</option>
                {['Piston & Rings', 'Gasket Set', 'Spark Plug', 'Timing Chain', 'Valve & Cam', 'Oil Seal'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}

          <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--admin-border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fff' }}>Sellable Variants (Sizes / Tyre Options)</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--admin-text-muted)' }}>
                  Add per-option SKU, price, and stock (e.g. M, L, XL or 90/90-17). Leave empty for a single-option product.
                </div>
              </div>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={addVariantRow} style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}>
                <Plus size={13} /> Add Option
              </button>
            </div>
            {variants.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {variants.map((v, idx) => (
                  <div key={v.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 0.8fr 0.7fr auto', gap: '0.45rem', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Option (Size)"
                      value={v.optionName}
                      onChange={(e) => updateVariantField(idx, 'optionName', e.target.value)}
                    />
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Label (M / 90/90-17)"
                      value={v.label}
                      onChange={(e) => updateVariantField(idx, 'label', e.target.value)}
                    />
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Variant SKU"
                      value={v.sku}
                      onChange={(e) => updateVariantField(idx, 'sku', e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      className="admin-input"
                      placeholder="Price"
                      value={v.price}
                      onChange={(e) => updateVariantField(idx, 'price', e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      className="admin-input"
                      placeholder="Stock"
                      value={v.stock}
                      onChange={(e) => updateVariantField(idx, 'stock', e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeVariantRow(idx)}
                      aria-label="Remove variant"
                      style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', padding: 4 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>Description</label>
            <textarea className="admin-input" rows={3} style={{ width: '100%' }} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 6 }}>
              Upload Product Image or Choose Studio Preset
            </label>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: 8 }}>
              <input type="text" className="admin-input" style={{ flex: 1 }} value={selectedImage} onChange={(e) => setSelectedImage(e.target.value)} />
              <label
                className="admin-btn admin-btn-secondary"
                style={{ cursor: uploading ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}
              >
                <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  onChange={handleImageFileChange}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {sampleImagePresets.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setSelectedImage(p.url)}
                  style={{
                    padding: 6, borderRadius: 6, cursor: 'pointer',
                    background: selectedImage === p.url ? 'rgba(245,158,11,0.12)' : '#fff',
                    border: `1px solid ${selectedImage === p.url ? 'var(--admin-gold)' : 'var(--admin-border-subtle)'}`,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  }}
                >
                  <img src={p.url} alt={p.label} style={{ width: 40, height: 40, objectFit: 'contain' }} />
                  <span style={{ fontSize: '0.68rem', color: '#142D4E', fontWeight: 700 }}>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={loading || uploading}>
              <Check size={15} /> {loading ? 'Saving...' : isEditing ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
