import { useState, useEffect } from 'react'
import {
  Bike,
  Search,
  Plus,
  Trash2,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Filter,
  Layers,
  Wrench,
  ShieldCheck,
  X,
  ExternalLink,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { bikeCompanies } from '../../data/bikeData.js'
import { productsApi } from '../../services/api.js'

// Sample fitment database mapping
const initialFitmentDb = {
  'royal-enfield': {
    'classic-350': [
      { id: 'fit-1', productId: 'p1', name: 'High-Flow Washable Air Filter', sku: 'MDC-AF-001', category: 'air-filters', type: 'Direct Bolt-On', yearRange: '2021 - 2026 (J-Series)', verified: true },
      { id: 'fit-2', productId: 'p2', name: 'Sintered Front Brake Pad Set', sku: 'MDC-BP-002', category: 'brake-parts', type: 'Direct Bolt-On', yearRange: '2016 - 2026', verified: true },
      { id: 'fit-3', productId: 'p6', name: 'High-Temp Engine Oil Filter Set', sku: 'MDC-OF-006', category: 'engine-parts', type: 'OEM Spec Replacement', yearRange: 'All Classic 350', verified: true },
      { id: 'fit-4', productId: 'p7', name: 'Brass Heavy-Duty Drive Chain', sku: 'MDC-CS-007', category: 'chain-sprocket', type: 'OEM Fitment (520 Pitch)', yearRange: '2021 - 2026', verified: true },
    ],
    'hunter-350': [
      { id: 'fit-5', productId: 'p1', name: 'High-Flow Washable Air Filter', sku: 'MDC-AF-001', category: 'air-filters', type: 'Direct Bolt-On', yearRange: '2022 - 2026', verified: true },
      { id: 'fit-6', productId: 'p2', name: 'Sintered Front Brake Pad Set', sku: 'MDC-BP-002', category: 'brake-parts', type: 'Direct Bolt-On', yearRange: '2022 - 2026', verified: true },
    ],
    'himalayan-450': [
      { id: 'fit-7', productId: 'p3', name: 'Auxiliary High-Candela LED Fog Lights', sku: 'MDC-LT-003', category: 'lighting', type: 'Crash Guard Bracket Fit', yearRange: '2023 - 2026', verified: true },
    ],
  },
  'ktm': {
    'duke-390': [
      { id: 'fit-8', productId: 'p2', name: 'Ceramic Carbon Front Brake Pads', sku: 'MDC-BP-002', category: 'brake-parts', type: 'Track Spec (Bybre Caliper)', yearRange: '2017 - 2026 (Gen 2 & 3)', verified: true },
      { id: 'fit-9', productId: 'p7', name: 'X-Ring High-Tensile Gold Chain', sku: 'MDC-CS-007', category: 'chain-sprocket', type: 'Performance Spec (520)', yearRange: 'All Duke 390', verified: true },
      { id: 'fit-10', productId: 'p1', name: 'Washable Performance Air Filter', sku: 'MDC-AF-001', category: 'air-filters', type: 'Direct Airbox Replacement', yearRange: '2017 - 2023', verified: true },
    ],
    'rc-390': [
      { id: 'fit-11', productId: 'p2', name: 'Ceramic Carbon Front Brake Pads', sku: 'MDC-BP-002', category: 'brake-parts', type: 'Track Spec (Bybre Caliper)', yearRange: '2017 - 2026', verified: true },
    ],
  },
  'yamaha': {
    'r15-v4': [
      { id: 'fit-12', productId: 'p1', name: 'High-Flow Washable Air Filter', sku: 'MDC-AF-001', category: 'air-filters', type: 'Direct Airbox Fitment', yearRange: '2021 - 2026', verified: true },
      { id: 'fit-13', productId: 'p2', name: 'Sintered Front Brake Pad Set', sku: 'MDC-BP-002', category: 'brake-parts', type: 'OEM Spec', yearRange: '2021 - 2026', verified: true },
    ],
    'mt-15': [
      { id: 'fit-14', productId: 'p1', name: 'High-Flow Washable Air Filter', sku: 'MDC-AF-001', category: 'air-filters', type: 'Direct Airbox Fitment', yearRange: '2019 - 2026', verified: true },
    ],
  },
}

export default function AdminFitment() {
  const [brands, setBrands] = useState(bikeCompanies || [])
  const [selectedBrand, setSelectedBrand] = useState('royal-enfield')
  const [selectedModel, setSelectedModel] = useState('classic-350')
  const [fitmentMap, setFitmentMap] = useState(initialFitmentDb)
  const [catalogProducts, setCatalogProducts] = useState([])
  const [searchPart, setSearchPart] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newPartId, setNewPartId] = useState('')
  const [newPartType, setNewPartType] = useState('Direct Bolt-On')
  const [newPartYears, setNewPartYears] = useState('2021 - 2026 (All Variants)')
  const [toastMessage, setToastMessage] = useState('')

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  // Load products for the add modal
  useEffect(() => {
    productsApi.getAll({ limit: 100 }).then((res) => {
      if (res?.data?.items) setCatalogProducts(res.data.items)
    }).catch(() => {})
  }, [])

  const currentBrandObj = brands.find((b) => b.id === selectedBrand) || brands[0]
  const currentModels = currentBrandObj?.models || [
    { id: 'classic-350', name: 'Classic 350' },
    { id: 'hunter-350', name: 'Hunter 350' },
    { id: 'himalayan-450', name: 'Himalayan 450' },
  ]

  const activeFitmentList = fitmentMap[selectedBrand]?.[selectedModel] || []

  const filteredFitment = activeFitmentList.filter((item) => {
    const hay = `${item.name} ${item.sku} ${item.category}`.toLowerCase()
    const matchSearch = !searchPart || hay.includes(searchPart.toLowerCase())
    const matchCategory = categoryFilter === 'ALL' || item.category === categoryFilter
    return matchSearch && matchCategory
  })

  function handleAddFitment(e) {
    e.preventDefault()
    if (!newPartId) {
      alert('Please select a product from the catalog')
      return
    }

    const prod = catalogProducts.find((p) => p.id === newPartId)
    const newEntry = {
      id: `fit-${Date.now()}`,
      productId: newPartId,
      name: prod?.name || 'Motorcycle Spare Part',
      sku: prod?.sku || `MDC-${newPartId}`,
      category: prod?.category || 'accessories',
      type: newPartType,
      yearRange: newPartYears,
      verified: true,
    }

    setFitmentMap((prev) => {
      const brandData = { ...(prev[selectedBrand] || {}) }
      const modelData = [...(brandData[selectedModel] || [])]
      modelData.push(newEntry)
      brandData[selectedModel] = modelData
      return { ...prev, [selectedBrand]: brandData }
    })

    showToast(`Added ${newEntry.name} to ${selectedBrand} / ${selectedModel}`)
    setAddModalOpen(false)
  }

  function handleRemoveFitment(id, name) {
    if (!window.confirm(`Remove fitment compatibility for "${name}"?`)) return
    setFitmentMap((prev) => {
      const brandData = { ...(prev[selectedBrand] || {}) }
      const modelData = (brandData[selectedModel] || []).filter((f) => f.id !== id)
      brandData[selectedModel] = modelData
      return { ...prev, [selectedBrand]: brandData }
    })
    showToast(`Fitment removed for ${name}`)
  }

  return (
    <AdminLayout title="Motorcycle Fitment & Compatibility Engine">
      {/* ── Toast ── */}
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

      {/* ── Hierarchy Breadcrumb Bar ── */}
      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--admin-border-subtle)',
          borderRadius: 10,
          padding: '12px 20px',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: '0.85rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--admin-gold)', fontWeight: 700 }}>
          <Bike size={18} /> Fitment Path:
        </div>
        <span style={{ color: '#fff', fontWeight: 700 }}>
          {currentBrandObj?.name || 'Royal Enfield'}
        </span>
        <ChevronRight size={14} color="var(--admin-text-dim)" />
        <span style={{ color: '#fff', fontWeight: 700 }}>
          {currentModels.find((m) => m.id === selectedModel)?.name || selectedModel}
        </span>
        <ChevronRight size={14} color="var(--admin-text-dim)" />
        <span style={{ color: 'var(--admin-text-muted)' }}>
          {activeFitmentList.length} Compatible Spares Registered
        </span>
      </div>

      {/* ── 3-Column Split Interface ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '240px 240px 1fr', gap: '1.25rem' }}>
        {/* ── Column 1: Motorcycle Brand ── */}
        <div className="admin-card" style={{ padding: 16 }}>
          <div className="admin-card-header" style={{ marginBottom: 12, paddingBottom: 8 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-text-dim)' }}>
              1. Select Brand
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '65vh', overflowY: 'auto' }}>
            {brands.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedBrand(b.id)
                  const firstModel = b.models?.[0]?.id || 'standard'
                  setSelectedModel(firstModel)
                }}
                style={{
                  textAlign: 'left',
                  border: 'none',
                  background: selectedBrand === b.id ? 'rgba(197, 160, 89, 0.15)' : 'transparent',
                  borderLeft: selectedBrand === b.id ? '3px solid var(--admin-gold)' : '3px solid transparent',
                  color: selectedBrand === b.id ? 'var(--admin-gold)' : '#cbd5e1',
                  padding: '10px 12px',
                  borderRadius: 6,
                  fontWeight: selectedBrand === b.id ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>{b.name}</span>
                <ChevronRight size={14} opacity={selectedBrand === b.id ? 1 : 0.3} />
              </button>
            ))}
          </div>
        </div>

        {/* ── Column 2: Motorcycle Model ── */}
        <div className="admin-card" style={{ padding: 16 }}>
          <div className="admin-card-header" style={{ marginBottom: 12, paddingBottom: 8 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-text-dim)' }}>
              2. Select Model
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '65vh', overflowY: 'auto' }}>
            {currentModels.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedModel(m.id)}
                style={{
                  textAlign: 'left',
                  border: 'none',
                  background: selectedModel === m.id ? 'rgba(0, 230, 118, 0.12)' : 'transparent',
                  borderLeft: selectedModel === m.id ? '3px solid #00e676' : '3px solid transparent',
                  color: selectedModel === m.id ? '#00e676' : '#cbd5e1',
                  padding: '10px 12px',
                  borderRadius: 6,
                  fontWeight: selectedModel === m.id ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>{m.name}</span>
                <ChevronRight size={14} opacity={selectedModel === m.id ? 1 : 0.3} />
              </button>
            ))}
          </div>
        </div>

        {/* ── Column 3: Compatible Parts List ── */}
        <div className="admin-card">
          <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="admin-card-title">
                <Wrench size={18} color="var(--admin-gold)" />
                Compatible Spare Parts ({filteredFitment.length})
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', marginTop: 2 }}>
                Parts verified to mount on {currentBrandObj?.name} {selectedModel}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 8, top: 9, color: 'var(--admin-text-dim)' }} />
                <input
                  type="text"
                  placeholder="Filter parts..."
                  className="admin-input"
                  style={{ paddingLeft: 28, fontSize: '0.78rem', height: 32 }}
                  value={searchPart}
                  onChange={(e) => setSearchPart(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="admin-btn admin-btn-primary"
                style={{ fontSize: '0.78rem', height: 32 }}
                onClick={() => setAddModalOpen(true)}
              >
                <Plus size={14} /> Add Compatible Part
              </button>
            </div>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Part / Name</th>
                  <th>Category</th>
                  <th>Fitment Type</th>
                  <th>Year / Variant</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFitment.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '2.5rem' }}>
                      No compatible parts currently mapped for this bike model.
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => setAddModalOpen(true)}
                        >
                          + Map First Compatible Part
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredFitment.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#fff' }}>{item.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>
                          SKU: {item.sku}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.78rem', textTransform: 'capitalize' }}>
                        {item.category.replace(/-/g, ' ')}
                      </td>
                      <td style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--admin-gold)' }}>
                        {item.type}
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                        {item.yearRange}
                      </td>
                      <td>
                        <span className="badge-status active">VERIFIED FIT</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          style={{ padding: '5px 8px', fontSize: '0.72rem' }}
                          onClick={() => handleRemoveFitment(item.id, item.name)}
                          title="Remove compatibility mapping"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Add Compatible Part Modal ── */}
      {addModalOpen && (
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
              maxWidth: 520,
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
                Map Compatible Spare Part
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddFitment}>
              <div style={{ marginBottom: 14, background: 'rgba(255,255,255,0.03)', padding: 10, borderRadius: 6 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                  TARGET MOTORCYCLE:
                </span>
                <div style={{ fontWeight: 800, color: '#00e676', fontSize: '0.9rem' }}>
                  {currentBrandObj?.name} · {selectedModel}
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Select Catalog Product *
                </label>
                <select
                  className="admin-select"
                  value={newPartId}
                  onChange={(e) => setNewPartId(e.target.value)}
                  style={{ width: '100%' }}
                  required
                >
                  <option value="">-- Choose Spare Part from Catalog --</option>
                  {catalogProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku || `MDC-${p.id}`}) — ₹{p.price}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Fitment Classification *
                </label>
                <select
                  className="admin-select"
                  value={newPartType}
                  onChange={(e) => setNewPartType(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="Direct Bolt-On">Direct Bolt-On (OEM Replacement)</option>
                  <option value="Performance Upgrade">Performance Upgrade Spec</option>
                  <option value="Track Spec">Track Spec (Bybre / Brembo Fit)</option>
                  <option value="Crash Guard Bracket Required">Crash Guard Bracket Required</option>
                  <option value="Universal With Adapter">Universal With Adapter</option>
                </select>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Applicable Years & Variants
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2021 - 2026 (J-Series Reborn)"
                  className="admin-input"
                  value={newPartYears}
                  onChange={(e) => setNewPartYears(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  Register Compatibility
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
