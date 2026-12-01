import { useState } from 'react'
import { X, Upload, Image, Check, AlertCircle } from 'lucide-react'
import { productsApi } from '../../services/api.js'

const sampleImagePresets = [
  { label: 'Air Filter', url: '/commuter_air_filter.jpg' },
  { label: 'Brake Pads', url: '/Commuter_Front_Brake_Pad_Set.jpg' },
  { label: 'LED Headlamp', url: '/LED_Headlamp_Bulb.jpg' },
  { label: 'Mirrors', url: '/Universal_Rear_View_Mirrors.jpg' },
  { label: 'Puncture Kit', url: '/Tubeless_Puncture_Repair_Kit.jpg' },
  { label: 'Chain & Sprocket', url: '/standard_chain_&_sprocket_kit.jpg' },
  { label: 'Engine Oil Filter', url: '/engine_oil_filter.jpg' },
  { label: 'Clutch Cable', url: '/universal_clutch_cable.jpg' },
]

export default function AdminProductForm({ product, categories, onClose, onSaved }) {
  const isEditing = Boolean(product)

  const [name, setName] = useState(product?.product_name || '')
  const [sku, setSku] = useState(product?.sku || `MDC-${Math.floor(1000 + Math.random() * 9000)}`)
  const [categoryId, setCategoryId] = useState(product?.category_id || (categories[0]?.category_id || 1))
  const [brand, setBrand] = useState(product?.brand || 'Moto DC Pitshop')
  const [description, setDescription] = useState(product?.description || '')
  const [price, setPrice] = useState(product?.price || '')
  const [discount, setDiscount] = useState(product?.discount || product?.discount_percent || 0)
  const [stock, setStock] = useState(product?.stock_quantity !== undefined ? product.stock_quantity : 20)
  const [status, setStatus] = useState(product?.status || 'ACTIVE')
  const [compatibleModels, setCompatibleModels] = useState(product?.compatibleModels || product?.compatibility || '')

  // Images state
  const [selectedImage, setSelectedImage] = useState(product?.image_url || '/commuter_air_filter.jpg')
  const [imageFiles, setImageFiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('Product Name is required')
      return
    }
    if (!sku.trim()) {
      setError('SKU is required')
      return
    }
    const numPrice = parseFloat(price)
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Valid price (>= 0) is required')
      return
    }
    const numStock = parseInt(stock, 10)
    if (isNaN(numStock) || numStock < 0) {
      setError('Valid stock quantity (>= 0) is required')
      return
    }

    try {
      setLoading(true)
      const payload = {
        product_name: name.trim(),
        sku: sku.trim(),
        category_id: categoryId,
        brand: brand.trim(),
        description: description.trim(),
        price: numPrice,
        discount: Number(discount) || 0,
        compatibleModels: compatibleModels.trim(),
        stock_quantity: numStock,
        status: numStock === 0 ? 'OUT_OF_STOCK' : status,
        images: [selectedImage],
      }

      let savedId = product?.product_id
      if (isEditing) {
        await productsApi.update(product.product_id, payload)
      } else {
        const res = await productsApi.create(payload)
        savedId = res?.data?.product_id
      }

      // If user uploaded new physical files
      if (imageFiles.length > 0 && savedId) {
        const formData = new FormData()
        for (const file of imageFiles) {
          formData.append('images', file)
        }
        await productsApi.uploadImages(savedId, formData).catch(() => {})
      }

      onSaved()
    } catch (err) {
      setError(err.message || 'Failed to save product')
    } finally {
      setLoading(false)
    }
  }

  function handleFileChange(e) {
    if (e.target.files) {
      const filesArr = Array.from(e.target.files)
      setImageFiles(filesArr)
      // Local preview of first file
      const previewUrl = URL.createObjectURL(filesArr[0])
      setSelectedImage(previewUrl)
    }
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.8)',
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
        borderRadius: '12px',
        width: '100%',
        maxWidth: '700px',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.7)',
        padding: '1.75rem',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--admin-border-subtle)', paddingBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff' }}>
            {isEditing ? 'Edit Motorcycle Spare Part' : 'Add New Spare Part / Accessory'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--admin-text-dim)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div style={{ background: 'var(--admin-red-glow)', border: '1px solid var(--admin-red)', color: '#fff', padding: '0.75rem', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1rem', fontSize: '0.85rem' }}>
            <AlertCircle size={16} color="var(--admin-red)" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {/* Row 1: Name & SKU */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Product Name *
              </label>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="e.g. Sintered Front Brake Pad Set"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                SKU *
              </label>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="e.g. MDC-BP-002"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Row 2: Category & Brand */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Category *
              </label>
              <select
                className="admin-select"
                style={{ width: '100%' }}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Brand / Manufacturer
              </label>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="e.g. Brembo / K&N / Moto DC"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
          </div>

          {/* Row 3: Price, Discount, Stock, Status */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Price (₹ INR) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="1299"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Discount (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Stock Units *
              </label>
              <input
                type="number"
                min="0"
                className="admin-input"
                style={{ width: '100%' }}
                placeholder="25"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                Status
              </label>
              <select
                className="admin-select"
                style={{ width: '100%' }}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="OUT_OF_STOCK">OUT OF STOCK</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
              Description & Specifications
            </label>
            <textarea
              className="admin-input"
              rows={3}
              style={{ width: '100%', resize: 'vertical' }}
              placeholder="High friction compound, compatibility details, dyno specs..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Compatible Motorcycle Models */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
              Compatible Motorcycle Models
            </label>
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%' }}
              placeholder="e.g. Royal Enfield Classic 350, Hunter 350, Himalayan 450, KTM Duke 390"
              value={compatibleModels}
              onChange={(e) => setCompatibleModels(e.target.value)}
            />
            <p style={{ fontSize: '0.7rem', color: 'var(--admin-text-dim)', marginTop: 4, marginBottom: 0 }}>
              Comma-separated motorcycle models verified for 100% direct fitment.
            </p>
          </div>

          {/* Image Selection / Upload */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 8, textTransform: 'uppercase' }}>
              Product Image (Preset or Upload)
            </label>

            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <img
                src={selectedImage}
                alt="Preview"
                style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8, border: '2px solid var(--admin-gold)' }}
              />
              <div style={{ flex: 1 }}>
                <input
                  type="file"
                  id="admin-product-file"
                  multiple
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <label
                  htmlFor="admin-product-file"
                  className="admin-btn admin-btn-secondary"
                  style={{ cursor: 'pointer', display: 'inline-flex', marginBottom: 8 }}
                >
                  <Upload size={14} /> Upload Custom Images
                </label>
                <p style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', margin: 0 }}>
                  Supports JPG, PNG, WEBP up to 5MB each.
                </p>
              </div>
            </div>

            {/* Presets */}
            <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--admin-text-dim)', marginBottom: 6 }}>OR CHOOSE FROM PRESETS:</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {sampleImagePresets.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setSelectedImage(p.url)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: 6,
                    background: selectedImage === p.url ? 'var(--admin-gold-glow)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${selectedImage === p.url ? 'var(--admin-gold)' : 'var(--admin-border-subtle)'}`,
                    borderRadius: 6,
                    cursor: 'pointer',
                    color: '#fff',
                    fontSize: '0.7rem',
                    textAlign: 'left',
                  }}
                >
                  <img src={p.url} alt={p.label} style={{ width: 26, height: 26, objectFit: 'cover', borderRadius: 4 }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--admin-border-subtle)' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : isEditing ? 'Update Product' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
