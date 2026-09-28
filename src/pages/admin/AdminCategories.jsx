import { useState, useEffect } from 'react'
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle,
  FolderTree,
  Image as ImageIcon,
  X,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { categoriesApi } from '../../services/api.js'

export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)

  // Form State
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catParent, setCatParent] = useState('')
  const [catImage, setCatImage] = useState('/commuter_air_filter.jpg')
  const [catStatus, setCatStatus] = useState('ACTIVE')
  const [formError, setFormError] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  async function loadCategories() {
    try {
      setLoading(true)
      const res = await categoriesApi.getAll()
      if (res?.data) {
        setCategories(res.data || [])
      }
    } catch (err) {
      console.error('Failed to load categories', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  function openCreateModal() {
    setEditingCategory(null)
    setCatName('')
    setCatDesc('')
    setCatParent('')
    setCatImage('/commuter_air_filter.jpg')
    setCatStatus('ACTIVE')
    setFormError('')
    setModalOpen(true)
  }

  function openEditModal(c) {
    setEditingCategory(c)
    setCatName(c.category_name)
    setCatDesc(c.description || '')
    setCatParent(c.parent_category_id ? String(c.parent_category_id) : '')
    setCatImage(c.image_url || '/commuter_air_filter.jpg')
    setCatStatus(c.status)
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

    try {
      const payload = {
        category_name: catName.trim(),
        description: catDesc.trim(),
        parent_category_id: catParent ? parseInt(catParent, 10) : null,
        image_url: catImage,
        status: catStatus,
      }

      if (editingCategory) {
        await categoriesApi.update(editingCategory.category_id, payload)
        showToast('Category updated successfully')
      } else {
        await categoriesApi.create(payload)
        showToast('Category created successfully')
      }

      setModalOpen(false)
      loadCategories()
    } catch (err) {
      setFormError(err.message || 'Error saving category')
    }
  }

  async function handleDeleteCategory(c) {
    if (c.product_count > 0) {
      alert(`Cannot delete "${c.category_name}". It currently has ${c.product_count} products assigned. Please reassign or delete the products first.`)
      return
    }

    if (!window.confirm(`Are you sure you want to delete category "${c.category_name}"?`)) return

    try {
      await categoriesApi.delete(c.category_id)
      showToast('Category deleted')
      loadCategories()
    } catch (err) {
      alert(err.message)
    }
  }

  return (
    <AdminLayout title="Category Hierarchy & Management">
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

      {/* Action Header */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff', margin: 0 }}>
              Motorcycle Spares Categories
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)', margin: '4px 0 0 0' }}>
              Organize parts into main and subcategories with safety constraints.
            </p>
          </div>
          <button type="button" className="admin-btn admin-btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> New Category
          </button>
        </div>
      </div>

      {/* Categories Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Banner</th>
                <th>Category Name</th>
                <th>Slug</th>
                <th>Parent Category</th>
                <th>Products</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading categories…
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No categories configured yet.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const parent = categories.find((p) => p.category_id === cat.parent_category_id)
                  return (
                    <tr key={cat.category_id}>
                      <td style={{ width: 60 }}>
                        <img
                          src={cat.image_url || '/commuter_air_filter.jpg'}
                          alt={cat.category_name}
                          style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--admin-border-subtle)' }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#fff' }}>{cat.category_name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{cat.description || 'No description'}</div>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.75rem', color: 'var(--admin-gold)' }}>{cat.slug}</code>
                      </td>
                      <td>
                        {parent ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--admin-blue)', fontSize: '0.8rem' }}>
                            <FolderTree size={14} /> {parent.category_name}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--admin-text-dim)', fontSize: '0.78rem' }}>Root Category</span>
                        )}
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: cat.product_count > 0 ? '#fff' : 'var(--admin-text-dim)' }}>
                          {cat.product_count || 0} parts
                        </span>
                      </td>
                      <td>
                        <span className={`badge-status ${(cat.status || 'ACTIVE').toLowerCase()}`}>
                          {cat.status || 'ACTIVE'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '5px 8px' }}
                            onClick={() => openEditModal(cat)}
                            title="Edit Category"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            style={{ padding: '5px 8px' }}
                            onClick={() => handleDeleteCategory(cat)}
                            title="Delete Category"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Category Modal ── */}
      {modalOpen && (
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
            maxWidth: '520px',
            padding: '1.75rem',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--admin-border-subtle)', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>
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

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                  Parent Category (Optional for Subcategory)
                </label>
                <select
                  className="admin-select"
                  style={{ width: '100%' }}
                  value={catParent}
                  onChange={(e) => setCatParent(e.target.value)}
                >
                  <option value="">None (Top-Level Root Category)</option>
                  {categories
                    .filter((c) => !editingCategory || c.category_id !== editingCategory.category_id)
                    .map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name}
                      </option>
                    ))}
                </select>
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
                  Image URL / Preset
                </label>
                <input
                  type="text"
                  className="admin-input"
                  style={{ width: '100%' }}
                  value={catImage}
                  onChange={(e) => setCatImage(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 4 }}>
                  Status
                </label>
                <select
                  className="admin-select"
                  style={{ width: '100%' }}
                  value={catStatus}
                  onChange={(e) => setCatStatus(e.target.value)}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
