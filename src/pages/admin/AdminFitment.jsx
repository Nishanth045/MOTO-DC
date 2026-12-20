import { useState, useEffect, useCallback } from 'react'
import { Bike, Wrench, Plus, Trash2, Search, ChevronRight, X, RefreshCw } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { bikesApi, productsApi, unwrapApiData } from '../../services/api'

export default function AdminFitment() {
  const [brands, setBrands] = useState([])
  const [selectedBrandId, setSelectedBrandId] = useState('')
  const [selectedModelId, setSelectedModelId] = useState('')
  const [fitments, setFitments] = useState([])
  const [catalogProducts, setCatalogProducts] = useState([])
  const [searchPart, setSearchPart] = useState('')
  const [loadingBrands, setLoadingBrands] = useState(true)
  const [loadingFitments, setLoadingFitments] = useState(false)
  const [error, setError] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newPartId, setNewPartId] = useState('')
  const [newPartYearFrom, setNewPartYearFrom] = useState('')
  const [newPartYearTo, setNewPartYearTo] = useState('')
  const [newPartVariant, setNewPartVariant] = useState('')
  const [newPartNotes, setNewPartNotes] = useState('Direct Bolt-On')
  const [saving, setSaving] = useState(false)

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3200)
  }

  const loadBootstrap = useCallback(async () => {
    setLoadingBrands(true)
    setError('')
    try {
      const [brandRaw, prodRaw] = await Promise.all([
        bikesApi.getBrands(),
        productsApi.getAdminAll({ limit: 200 }),
      ])
      const brandList = unwrapApiData(brandRaw)
      const prodRes = unwrapApiData(prodRaw)
      const normalizedBrands = Array.isArray(brandList) ? brandList : []
      setBrands(normalizedBrands)
      setCatalogProducts(Array.isArray(prodRes?.items) ? prodRes.items : [])
      if (normalizedBrands.length > 0 && !selectedBrandId) {
        const firstBrand = normalizedBrands[0]
        setSelectedBrandId(firstBrand.dbId || firstBrand.id)
        const firstModel = firstBrand.models?.[0]
        if (firstModel) {
          setSelectedModelId(firstModel.dbId || firstModel.id)
        }
      }
    } catch (err) {
      console.error('Failed to load fitment bootstrap data', err)
      setError(err.message || 'Unable to load motorcycle brands and catalog')
    } finally {
      setLoadingBrands(false)
    }
  }, [selectedBrandId])

  useEffect(() => {
    loadBootstrap()
  }, [loadBootstrap])

  const currentBrandObj = brands.find((b) => (b.dbId || b.id) === selectedBrandId) || brands[0] || null
  const currentModels = currentBrandObj?.models || []
  const currentModelObj =
    currentModels.find((m) => (m.dbId || m.id) === selectedModelId) || currentModels[0] || null

  const loadFitments = useCallback(async (modelDbId) => {
    if (!modelDbId) {
      setFitments([])
      return
    }
    setLoadingFitments(true)
    try {
      const resData = unwrapApiData(await bikesApi.getFitments({ bikeModelId: modelDbId }))
      const list = Array.isArray(resData?.fitments) ? resData.fitments : Array.isArray(resData) ? resData : []
      setFitments(list)
    } catch (err) {
      console.error('Failed to load fitment mappings', err)
      setFitments([])
    } finally {
      setLoadingFitments(false)
    }
  }, [])

  useEffect(() => {
    const targetModelId = currentModelObj?.dbId || currentModelObj?.id
    if (targetModelId) {
      loadFitments(targetModelId)
    }
  }, [currentModelObj?.dbId, currentModelObj?.id, loadFitments])

  const filteredFitments = fitments.filter((f) => {
    const q = searchPart.trim().toLowerCase()
    if (!q) return true
    return (
      String(f.productName || '').toLowerCase().includes(q) ||
      String(f.productBrand || '').toLowerCase().includes(q) ||
      String(f.notes || '').toLowerCase().includes(q) ||
      String(f.variant || '').toLowerCase().includes(q)
    )
  })

  async function handleAddFitment(e) {
    e.preventDefault()
    if (!newPartId) {
      alert('Please select a product from the catalog')
      return
    }
    const modelDbId = currentModelObj?.dbId || currentModelObj?.id
    if (!modelDbId || !currentBrandObj) {
      alert('Select a valid motorcycle brand and model first')
      return
    }

    setSaving(true)
    try {
      await bikesApi.addFitment({
        productId: newPartId,
        bikeModelId: modelDbId,
        brandName: currentBrandObj.name,
        modelName: currentModelObj.name,
        yearFrom: newPartYearFrom ? Number(newPartYearFrom) : null,
        yearTo: newPartYearTo ? Number(newPartYearTo) : null,
        variant: newPartVariant.trim() || null,
        notes: newPartNotes.trim() || null,
      })
      showToast(`Mapped compatible spare part to ${currentBrandObj.name} ${currentModelObj.name}`)
      setAddModalOpen(false)
      setNewPartId('')
      setNewPartVariant('')
      await loadFitments(modelDbId)
    } catch (err) {
      alert(err.message || 'Failed to register fitment mapping')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveFitment(fitment) {
    if (!window.confirm(`Remove fitment mapping for "${fitment.productName || 'this part'}"?`)) return
    try {
      await bikesApi.deleteFitment(fitment.id)
      showToast(`Removed fitment for ${fitment.productName || 'part'}`)
      await loadFitments(currentModelObj?.dbId || currentModelObj?.id)
    } catch (err) {
      alert(err.message || 'Failed to delete fitment mapping')
    }
  }

  return (
    <AdminLayout title="Motorcycle Fitment & Compatibility Engine">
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

      {/* Breadcrumb Bar */}
      <div
        className="admin-card"
        style={{
          padding: '0.85rem 1.25rem',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: '0.85rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--admin-red)', fontWeight: 700 }}>
            <Bike size={18} /> Fitment Path:
          </div>
          <span style={{ color: 'var(--admin-navy)', fontWeight: 700 }}>
            {currentBrandObj?.name || 'Loading…'}
          </span>
          <ChevronRight size={14} color="var(--admin-text-muted)" />
          <span style={{ color: 'var(--admin-navy)', fontWeight: 700 }}>
            {currentModelObj?.name || 'Select Model'}
          </span>
          <ChevronRight size={14} color="var(--admin-text-muted)" />
          <span style={{ color: 'var(--admin-text-muted)' }}>
            {fitments.length} Database Fitment Mappings
          </span>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn-secondary"
          style={{ padding: '6px 10px', fontSize: '0.78rem' }}
          onClick={() => loadFitments(currentModelObj?.dbId || currentModelObj?.id)}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* 3-Column Split Interface */}
      <div className="admin-fitment-grid">
        {/* Column 1: Motorcycle Brand */}
        <div className="admin-card" style={{ padding: 16 }}>
          <div className="admin-card-header" style={{ marginBottom: 12, paddingBottom: 8 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-text-muted)' }}>
              1. Brand ({brands.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '65vh', overflowY: 'auto' }}>
            {loadingBrands ? (
              <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.8rem', padding: 8 }}>Loading brands…</div>
            ) : (
              brands.map((b) => {
                const id = b.dbId || b.id
                const active = (currentBrandObj?.dbId || currentBrandObj?.id) === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedBrandId(id)
                      const nextModel = b.models?.[0]
                      setSelectedModelId(nextModel ? nextModel.dbId || nextModel.id : '')
                    }}
                    style={{
                      textAlign: 'left',
                      border: 'none',
                      background: active ? 'var(--admin-red-soft)' : 'transparent',
                      borderLeft: active ? '3px solid var(--admin-red)' : '3px solid transparent',
                      color: active ? 'var(--admin-red)' : 'var(--admin-text-body)',
                      padding: '10px 12px',
                      borderRadius: 6,
                      fontWeight: active ? 700 : 500,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span>{b.name}</span>
                    <ChevronRight size={14} opacity={active ? 1 : 0.3} />
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Column 2: Motorcycle Model */}
        <div className="admin-card" style={{ padding: 16 }}>
          <div className="admin-card-header" style={{ marginBottom: 12, paddingBottom: 8 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-text-muted)' }}>
              2. Model ({currentModels.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '65vh', overflowY: 'auto' }}>
            {currentModels.map((m) => {
              const id = m.dbId || m.id
              const active = (currentModelObj?.dbId || currentModelObj?.id) === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedModelId(id)}
                  style={{
                    textAlign: 'left',
                    border: 'none',
                    background: active ? 'rgba(20, 45, 78, 0.08)' : 'transparent',
                    borderLeft: active ? '3px solid var(--admin-navy)' : '3px solid transparent',
                    color: active ? 'var(--admin-navy)' : 'var(--admin-text-body)',
                    padding: '10px 12px',
                    borderRadius: 6,
                    fontWeight: active ? 700 : 500,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{m.name}</span>
                  <ChevronRight size={14} opacity={active ? 1 : 0.3} />
                </button>
              )
            })}
          </div>
        </div>

        {/* Column 3: Compatible Parts List */}
        <div className="admin-card">
          <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="admin-card-title">
                <Wrench size={18} color="var(--admin-red)" />
                Compatible Spare Parts ({filteredFitments.length})
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', marginTop: 2 }}>
                Parts linked in PostgreSQL for {currentBrandObj?.name} {currentModelObj?.name}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 8, top: 9, color: 'var(--admin-text-dim)' }} />
                <input
                  type="text"
                  placeholder="Filter mapped parts..."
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
                disabled={!currentModelObj}
              >
                <Plus size={14} /> Add Compatible Part
              </button>
            </div>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Brand</th>
                  <th>Years</th>
                  <th>Variant / Notes</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingFitments ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '2rem' }}>
                      Loading database fitment mappings…
                    </td>
                  </tr>
                ) : filteredFitments.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-dim)', padding: '2.5rem' }}>
                      No compatible parts mapped in PostgreSQL for this motorcycle model yet.
                      {catalogProducts.length > 0 && (
                        <div style={{ marginTop: 10 }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ fontSize: '0.75rem' }}
                            onClick={() => setAddModalOpen(true)}
                          >
                            + Map First Compatible Part
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredFitments.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{item.productName || item.productId}</div>
                        <div className="admin-mono" style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)' }}>ID: {item.productId}</div>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--admin-text-muted)' }}>
                        {item.productBrand || 'Moto DC'}
                      </td>
                      <td style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--admin-navy)' }}>
                        {item.yearFrom || item.yearTo ? `${item.yearFrom || 'All'} – ${item.yearTo || 'Present'}` : 'All Years'}
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
                        {[item.variant, item.notes].filter(Boolean).join(' · ') || 'Direct Fit'}
                      </td>
                      <td>
                        <span className="badge-status active">VERIFIED FIT</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          style={{ padding: '5px 8px', fontSize: '0.72rem' }}
                          onClick={() => handleRemoveFitment(item)}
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

      {/* Add Compatible Part Modal */}
      {addModalOpen && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal-dialog" style={{ maxWidth: 520, padding: 24 }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                Map Compatible Spare Part
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="admin-modal-close"
                aria-label="Close fitment modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddFitment}>
              <div className="admin-subpanel" style={{ marginBottom: 14, padding: 10 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  TARGET MOTORCYCLE:
                </span>
                <div style={{ fontWeight: 800, color: 'var(--admin-navy)', fontSize: '0.92rem' }}>
                  {currentBrandObj?.name} · {currentModelObj?.name}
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
                      {p.name} ({p.sku || String(p.id).slice(0, 8)}) — ₹{Number(p.price || 0).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                    Year From (Optional)
                  </label>
                  <input
                    type="number"
                    min="1980"
                    max="2035"
                    placeholder="e.g. 2021"
                    className="admin-input"
                    value={newPartYearFrom}
                    onChange={(e) => setNewPartYearFrom(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                    Year To (Optional)
                  </label>
                  <input
                    type="number"
                    min="1980"
                    max="2035"
                    placeholder="e.g. 2026"
                    className="admin-input"
                    value={newPartYearTo}
                    onChange={(e) => setNewPartYearTo(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Variant (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. ABS / Reborn / BS6"
                  className="admin-input"
                  value={newPartVariant}
                  onChange={(e) => setNewPartVariant(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Fitment Classification / Notes
                </label>
                <select
                  className="admin-select"
                  value={newPartNotes}
                  onChange={(e) => setNewPartNotes(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="Direct Bolt-On">Direct Bolt-On (OEM Replacement)</option>
                  <option value="Performance Upgrade">Performance Upgrade Spec</option>
                  <option value="Track Spec">Track Spec</option>
                  <option value="Bracket Required">Bracket / Adapter Required</option>
                  <option value="Universal Fit">Universal Fit</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Register Compatibility'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
