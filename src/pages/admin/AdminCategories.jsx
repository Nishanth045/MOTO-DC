import { useState, useEffect, useCallback } from 'react'
import {
  Plus,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { categoriesApi, unwrapApiData } from '../../services/api'

export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [catName, setCatName] = useState('')
  const [catSlug, setCatSlug] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catImage, setCatImage] = useState('')
  const [catSortOrder, setCatSortOrder] = useState(0)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3200)
  }

  const loadCategories = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = unwrapApiData(await categoriesApi.getAll())
      setCategories(Array.isArray(res) ? res : [])
    } catch (err) {
      console.error('Failed to load categories', err)
      setError(err.message || 'Unable to load categories')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  function handleOpenCreate() {
    setEditingCategory(null)
    setCatName('')
    setCatSlug('')
    setCatDesc('')
    setCatImage('/images/categories/accessories.webp')
    setCatSortOrder(categories.length + 1)
    setFormError('')
    setModalOpen(true)
  }

  function handleOpenEdit(c) {
    setEditingCategory(c)
    setCatName(c.name || '')
    setCatSlug(c.slug || '')
    setCatDesc(c.description || '')
    setCatImage(c.image || '')
    setCatSortOrder(Number(c.sortOrder ?? 0))
    setFormError('')
    setModalOpen(true)
  }

  async function handleSaveCategory(e) {
    e.preventDefault()
    setFormError('')
    if (!catName.trim()) {
      setFormError('Category name is required')
      return
    }

    setSaving(true)
    const slugVal =
      catSlug.trim() ||
      catName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

    const payload = {
      name: catName.trim(),
      slug: slugVal,
      description: catDesc.trim() || null,
      image: catImage.trim() || null,
      sortOrder: Number(catSortOrder || 0),
    }

    try {
      if (editingCategory) {
        await categoriesApi.update(editingCategory.id, payload)
        showToast('Category updated successfully')
      } else {
        await categoriesApi.create(payload)
        showToast('Category created successfully')
      }
      setModalOpen(false)
      await loadCategories()
    } catch (err) {
      setFormError(err.message || 'Error saving category')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteCategory(c) {
    if (Number(c.productCount || 0) > 0) {
      alert(`Cannot delete "${c.name}". It currently has ${c.productCount} products assigned.`)
      return
    }
    if (!window.confirm(`Are you sure you want to delete category "${c.name}"?`)) return

    try {
      await categoriesApi.delete(c.id)
      showToast('Category deleted')
      await loadCategories()
    } catch (err) {
      alert(err.message || 'Failed to delete category')
    }
  }

  return (
    <AdminLayout title="Category Management">
      {toastMessage && (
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
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontWeight: 600,
          fontSize: '0.85rem',
        }}>
          <CheckCircle size={16} color="var(--admin-gold)" />
          {toastMessage}
        </div>
      )}

      {error && (
        <div style={{ background: 'var(--admin-red-glow)', border: '1px solid var(--admin-red)', color: '#fff', padding: '0.85rem 1rem', borderRadius: 8, marginBottom: '1rem', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff', margin: 0 }}>
              Motorcycle Spare Parts Categories ({categories.length})
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)', margin: '4px 0 0 0' }}>
              Synced directly with Supabase PostgreSQL Category table.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={loadCategories}>
              <RefreshCw size={15} />
            </button>
            <button type="button" className="admin-btn admin-btn-primary" onClick={handleOpenCreate}>
              <Plus size={16} /> Add New Category
            </button>
          </div>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Category</th>
                <th>Slug</th>
                <th>Description</th>
                <th>Products</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading categories…
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No categories found.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id}>
                    <td style={{ fontWeight: 700, color: 'var(--admin-gold)' }}>{cat.sortOrder ?? 0}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {cat.image && (
                          <img
                            src={cat.image}
                            alt={cat.name}
                            style={{ width: 34, height: 34, objectFit: 'contain', background: '#fff', borderRadius: 6, padding: 2 }}
                          />
                        )}
                        <span style={{ fontWeight: 700, color: '#fff' }}>{cat.name}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--admin-text-dim)', fontSize: '0.78rem' }}>{cat.slug}</td>
                    <td style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem', maxWidth: 260 }}>
                      {cat.description || '—'}
                    </td>
                    <td>
                      <span className="badge-status active">{cat.productCount ?? 0}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 8px' }}
                          onClick={() => handleOpenEdit(cat)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          style={{ padding: '5px 8px' }}
                          onClick={() => handleDeleteCategory(cat)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Modal */}
      {modalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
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
            borderRadius: 12,
            width: '100%',
            maxWidth: 520,
            padding: '1.75rem',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--admin-border-subtle)', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                {editingCategory ? 'Edit Category' : 'Create Spare-Parts Category'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div style={{ background: 'var(--admin-red-glow)', border: '1px solid var(--admin-red)', color: '#fff', padding: '0.65rem', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 6, marginBottom: '1rem', fontSize: '0.8rem' }}>
                <AlertCircle size={15} color="var(--admin-red)" />
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCategory} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                  Category Name *
                </label>
                <input
                  type="text"
                  className="admin-input"
                  style={{ width: '100%' }}
                  placeholder="e.g. Performance Exhausts"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                    URL Slug
                  </label>
                  <input
                    type="text"
                    className="admin-input"
                    style={{ width: '100%' }}
                    placeholder="auto-generated-from-name"
                    value={catSlug}
                    onChange={(e) => setCatSlug(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                    Sort Order
                  </label>
                  <input
                    type="number"
                    className="admin-input"
                    style={{ width: '100%' }}
                    value={catSortOrder}
                    onChange={(e) => setCatSortOrder(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                  Description
                </label>
                <textarea
                  className="admin-input"
                  rows={2}
                  style={{ width: '100%' }}
                  placeholder="Brief summary of parts in this category"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                  Thumbnail Path / URL
                </label>
                <input
                  type="text"
                  className="admin-input"
                  style={{ width: '100%' }}
                  value={catImage}
                  onChange={(e) => setCatImage(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
