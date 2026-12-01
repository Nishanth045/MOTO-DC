import { useState, useEffect } from 'react'
import {
  Package,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ArrowUpDown,
  RefreshCw,
  ExternalLink,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import AdminProductForm from './AdminProductForm.jsx'
import { productsApi, categoriesApi } from '../../services/api.js'

export default function AdminProducts({ openNewModal = false }) {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Filters
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('')
  const [stockFilter, setStockFilter] = useState('')
  const [sort, setSort] = useState('newest')

  // Modals & Editing
  const [isModalOpen, setIsModalOpen] = useState(() => openNewModal || window.location.pathname === '/admin/products/new')
  const [editingProduct, setEditingProduct] = useState(null)
  const [stockUpdatingId, setStockUpdatingId] = useState(null)
  const [newStockVal, setNewStockVal] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  useEffect(() => {
    if (openNewModal || window.location.pathname === '/admin/products/new') {
      setIsModalOpen(true)
    }
  }, [openNewModal])

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  async function loadProducts() {
    try {
      setLoading(true)
      const res = await productsApi.getAll({
        search: search.trim() || undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        status: statusFilter || undefined,
        stock: stockFilter || undefined,
        sort,
        page,
        limit: 12,
      })
      if (res?.data) {
        setProducts(res.data.items || [])
        setTotal(res.data.total || 0)
        setTotalPages(res.data.totalPages || 1)
      }
    } catch (err) {
      console.error('Error fetching products', err)
    } finally {
      setLoading(false)
    }
  }

  async function loadCategories() {
    try {
      const res = await categoriesApi.getAll()
      if (res?.data) setCategories(res.data || [])
    } catch (err) {
      console.error('Error fetching categories', err)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  useEffect(() => {
    loadProducts()
  }, [page, categoryFilter, statusFilter, stockFilter, sort])

  function handleSearchSubmit(e) {
    e.preventDefault()
    setPage(1)
    loadProducts()
  }

  async function handleToggleStatus(prod) {
    const newStatus = prod.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await productsApi.updateStatus(prod.product_id, newStatus)
      showToast(`Product ${prod.product_name} is now ${newStatus}`)
      loadProducts()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleQuickStockUpdate(prodId) {
    const val = parseInt(newStockVal, 10)
    if (isNaN(val) || val < 0) return
    try {
      await productsApi.updateStock(prodId, val)
      setStockUpdatingId(null)
      showToast('Stock quantity updated')
      loadProducts()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleDelete(prod) {
    if (!window.confirm(`Are you sure you want to deactivate "${prod.product_name}"?`)) return
    try {
      await productsApi.delete(prod.product_id)
      showToast(`Product "${prod.product_name}" deactivated`)
      loadProducts()
    } catch (err) {
      alert(err.message)
    }
  }

  return (
    <AdminLayout title="Product & Inventory Management">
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

      {/* ── Action Bar & Filters ── */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: '1 1 280px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%', paddingLeft: '2.4rem' }}
                placeholder="Search by product name, SKU, or brand..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--admin-text-dim)' }} />
            </div>
            <button type="submit" className="admin-btn admin-btn-secondary">
              Search
            </button>
          </form>

          {/* Filter Dropdowns */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
            <select
              className="admin-select"
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.slug}>
                  {c.category_name}
                </option>
              ))}
            </select>

            <select
              className="admin-select"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>

            <select
              className="admin-select"
              value={stockFilter}
              onChange={(e) => { setStockFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Stock</option>
              <option value="low">Low Stock (≤ 5)</option>
              <option value="out">Out of Stock (0)</option>
            </select>

            <select
              className="admin-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>

            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => { setEditingProduct(null); setIsModalOpen(true); }}
            >
              <Plus size={16} /> Add Product
            </button>
          </div>
        </div>
      </div>

      {/* ── Products Table ── */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <Package size={18} color="var(--admin-gold)" />
            Product Catalog ({total} Items)
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            onClick={loadProducts}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Product Name & SKU</th>
                <th>Category</th>
                <th>Brand</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading product catalog…
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No products found matching filters.
                  </td>
                </tr>
              ) : (
                products.map((prod) => (
                  <tr key={prod.product_id}>
                    <td style={{ width: 60 }}>
                      <img
                        src={prod.image_url || '/commuter_air_filter.jpg'}
                        alt={prod.product_name}
                        style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--admin-border-subtle)' }}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#fff' }}>{prod.product_name}</div>
                      <code style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{prod.sku}</code>
                    </td>
                    <td>{prod.category_name || 'General'}</td>
                    <td>{prod.brand}</td>
                    <td style={{ fontWeight: 700, color: 'var(--admin-gold)' }}>
                      ₹{Number(prod.price || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      {stockUpdatingId === prod.product_id ? (
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          <input
                            type="number"
                            className="admin-input"
                            style={{ width: 70, padding: '3px 6px', fontSize: '0.8rem' }}
                            value={newStockVal}
                            onChange={(e) => setNewStockVal(e.target.value)}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            style={{ padding: '3px 7px', fontSize: '0.7rem' }}
                            onClick={() => handleQuickStockUpdate(prod.product_id)}
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '3px 7px', fontSize: '0.7rem' }}
                            onClick={() => setStockUpdatingId(null)}
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setStockUpdatingId(prod.product_id); setNewStockVal(prod.stock_quantity); }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: prod.stock_quantity === 0 ? 'var(--admin-red)' : prod.stock_quantity <= 5 ? '#eab308' : '#fff',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textDecoration: 'underline dotted',
                          }}
                          title="Click to edit stock"
                        >
                          {prod.stock_quantity} units
                        </button>
                      )}
                    </td>
                    <td>
                      <span className={`badge-status ${(prod.status || 'ACTIVE').toLowerCase()}`}>
                        {(prod.status || 'ACTIVE').replace('_', ' ')}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 8px' }}
                          title="Toggle Active / Inactive"
                          onClick={() => handleToggleStatus(prod)}
                        >
                          {prod.status === 'ACTIVE' ? <XCircle size={14} color="var(--admin-red)" /> : <CheckCircle size={14} color="var(--admin-green)" />}
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 8px' }}
                          title="Edit Product"
                          onClick={() => { setEditingProduct(prod); setIsModalOpen(true); }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          style={{ padding: '5px 8px' }}
                          title="Deactivate / Delete"
                          onClick={() => handleDelete(prod)}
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

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--admin-border-subtle)' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--admin-text-dim)' }}>
              Page {page} of {totalPages}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Product Create / Edit Modal ── */}
      {isModalOpen && (
        <AdminProductForm
          product={editingProduct}
          categories={categories}
          onClose={() => setIsModalOpen(false)}
          onSaved={() => {
            setIsModalOpen(false)
            showToast(editingProduct ? 'Product updated successfully' : 'Product created successfully')
            loadProducts()
          }}
        />
      )}
    </AdminLayout>
  )
}
