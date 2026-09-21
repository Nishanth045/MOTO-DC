/**
 * Collection.jsx — Dynamic category product listing page
 * Route: /collections/:category?brand=:brand&model=:model
 */
import { useEffect, useState, useCallback } from 'react'
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Search, SlidersHorizontal, ChevronRight, X, ShoppingBag, Heart, Star } from 'lucide-react'
import { partCategories, bikeCompanies, findCategory } from '../data/bikeData.js'
import { getProducts } from '../lib/api.js'

const SORT_OPTIONS = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'newest', label: 'Newest First' },
]

export default function Collection({ onAddToCart, onAddToWishlist, wishlist = [] }) {
  const { category } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const brandParam = searchParams.get('brand') || ''
  const modelParam = searchParams.get('model') || ''

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('popular')
  const [filterBrand, setFilterBrand] = useState(brandParam)
  const [filterModel, setFilterModel] = useState(modelParam)
  const [filterAvailability, setFilterAvailability] = useState('all')
  const [filterPrice, setFilterPrice] = useState({ min: '', max: '' })
  const [filtersOpen, setFiltersOpen] = useState(false)

  const catInfo = findCategory(category) || {
    slug: category,
    name: category?.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
    icon: '🔧',
    desc: 'Motorcycle parts and accessories',
  }

  const selectedCompany = bikeCompanies.find(
    (c) => c.id === filterBrand || c.name.toLowerCase() === filterBrand.toLowerCase()
  )

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (category) params.category = catInfo?.slug || category
      if (filterBrand) params.company = filterBrand
      if (filterModel) params.model = filterModel
      if (searchQuery) params.search = searchQuery

      const result = await getProducts(params)
      let items = Array.isArray(result?.items)
        ? result.items.map((item) => ({
            ...item,
            price: typeof item.price === 'number' ? `₹${item.price.toLocaleString('en-IN')}` : item.price,
          }))
        : []

      // Client-side sort
      if (sortBy === 'price-asc') items.sort((a, b) => (a.price_raw || 0) - (b.price_raw || 0))
      else if (sortBy === 'price-desc') items.sort((a, b) => (b.price_raw || 0) - (a.price_raw || 0))

      // Availability filter
      if (filterAvailability === 'in-stock') items = items.filter((p) => p.stock > 0)
      else if (filterAvailability === 'out-of-stock') items = items.filter((p) => p.stock === 0)

      setProducts(items)
    } catch (e) {
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [category, filterBrand, filterModel, searchQuery, sortBy, filterAvailability])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  // Sync URL params when filters change
  useEffect(() => {
    const params = {}
    if (filterBrand) params.brand = filterBrand
    if (filterModel) params.model = filterModel
    setSearchParams(params, { replace: true })
  }, [filterBrand, filterModel])

  const clearFilter = (type) => {
    if (type === 'brand') { setFilterBrand(''); setFilterModel('') }
    if (type === 'model') setFilterModel('')
    if (type === 'search') setSearchQuery('')
  }

  const activeFilters = [
    filterBrand && { type: 'brand', label: `Brand: ${selectedCompany?.name || filterBrand}` },
    filterModel && { type: 'model', label: `Model: ${filterModel}` },
    searchQuery && { type: 'search', label: `Search: "${searchQuery}"` },
  ].filter(Boolean)

  return (
    <div className="collection-page">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="breadcrumb-inner">
          <Link to="/" className="breadcrumb-link">Home</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <span className="breadcrumb-link">Parts</span>
          <ChevronRight size={14} className="breadcrumb-sep" />
          {filterBrand && (
            <>
              <Link to={`/bikes/${filterBrand}`} className="breadcrumb-link">
                {selectedCompany?.name || filterBrand}
              </Link>
              <ChevronRight size={14} className="breadcrumb-sep" />
            </>
          )}
          {filterModel && (
            <>
              <Link to={`/bikes/${filterBrand}/${filterModel.toLowerCase().replace(/\s+/g, '-')}`} className="breadcrumb-link">
                {filterModel}
              </Link>
              <ChevronRight size={14} className="breadcrumb-sep" />
            </>
          )}
          <span className="breadcrumb-current">{catInfo.name}</span>
        </div>
      </div>

      <div className="collection-layout">
        {/* Sidebar Filters */}
        <aside className={`collection-sidebar ${filtersOpen ? 'is-open' : ''}`}>
          <div className="sidebar-header">
            <span>Filters</span>
            <button className="sidebar-close mobile-only" onClick={() => setFiltersOpen(false)}><X size={18} /></button>
          </div>

          {/* Brand Filter */}
          <div className="filter-group">
            <h4 className="filter-group-title">Brand / Company</h4>
            <select
              className="filter-select-input"
              value={filterBrand}
              onChange={(e) => { setFilterBrand(e.target.value); setFilterModel('') }}
            >
              <option value="">All Brands</option>
              {bikeCompanies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {/* Model Filter */}
          {selectedCompany && (
            <div className="filter-group">
              <h4 className="filter-group-title">Bike Model</h4>
              <select
                className="filter-select-input"
                value={filterModel}
                onChange={(e) => setFilterModel(e.target.value)}
              >
                <option value="">All Models</option>
                {selectedCompany.models.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
              </select>
            </div>
          )}

          {/* Price Filter */}
          <div className="filter-group">
            <h4 className="filter-group-title">Price Range (₹)</h4>
            <div className="filter-price-row">
              <input
                type="number"
                placeholder="Min"
                className="filter-price-input"
                value={filterPrice.min}
                onChange={(e) => setFilterPrice((p) => ({ ...p, min: e.target.value }))}
              />
              <span style={{ color: 'var(--text-muted)' }}>—</span>
              <input
                type="number"
                placeholder="Max"
                className="filter-price-input"
                value={filterPrice.max}
                onChange={(e) => setFilterPrice((p) => ({ ...p, max: e.target.value }))}
              />
            </div>
          </div>

          {/* Availability */}
          <div className="filter-group">
            <h4 className="filter-group-title">Availability</h4>
            {['all', 'in-stock', 'out-of-stock'].map((val) => (
              <label key={val} className="filter-radio-label">
                <input
                  type="radio"
                  name="availability"
                  value={val}
                  checked={filterAvailability === val}
                  onChange={() => setFilterAvailability(val)}
                  className="filter-radio"
                />
                {val === 'all' ? 'All Items' : val === 'in-stock' ? 'In Stock' : 'Out of Stock'}
              </label>
            ))}
          </div>

          {/* Shop by Category */}
          <div className="filter-group">
            <h4 className="filter-group-title">Browse Categories</h4>
            <div className="filter-category-list">
              {partCategories.map((cat) => (
                <button
                  key={cat.slug}
                  className={`filter-category-item ${cat.slug === category ? 'is-active' : ''}`}
                  onClick={() => navigate(`/collections/${cat.slug}${filterBrand ? `?brand=${filterBrand}${filterModel ? `&model=${encodeURIComponent(filterModel)}` : ''}` : ''}`)}
                >
                  <img src={cat.image} alt={cat.name} className="sidebar-cat-thumb" />
                  <span>{cat.name}</span>
                  <ChevronRight size={13} />
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="collection-main">
          {/* Page Header */}
          <div className="collection-page-header">
            <div>
              <h1 className="collection-page-title">
                {catInfo.image && (
                  <img src={catInfo.image} alt={catInfo.name} className="collection-header-thumb" />
                )}
                {catInfo.name}
              </h1>
              <p className="collection-page-desc">{catInfo.desc}</p>
            </div>
          </div>

          {/* Active Filters */}
          {activeFilters.length > 0 && (
            <div className="active-filters-row">
              {activeFilters.map((f) => (
                <span key={f.type} className="active-filter-chip">
                  {f.label}
                  <button onClick={() => clearFilter(f.type)}><X size={12} /></button>
                </span>
              ))}
            </div>
          )}

          {/* Toolbar */}
          <div className="collection-toolbar">
            <div className="collection-search-wrap">
              <Search size={15} className="collection-search-icon" />
              <input
                type="search"
                placeholder={`Search ${catInfo.name}...`}
                className="collection-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="toolbar-right">
              <button className="filter-toggle-btn mobile-only" onClick={() => setFiltersOpen(true)}>
                <SlidersHorizontal size={15} /> Filters
              </button>
              <span className="result-count">{products.length} products</span>
              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="collection-loading">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="product-card-skeleton" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="collection-empty">
              <div className="collection-empty-icon">🔍</div>
              <h3>No products found</h3>
              <p>Try adjusting your filters or browse a different category.</p>
              <button className="button button-primary" onClick={() => { clearFilter('brand'); clearFilter('model'); clearFilter('search') }}>
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="collection-product-grid">
              {products.map((product) => (
                <div key={product.id} className="collection-product-card">
                  <div className="collection-product-img-wrap">
                    {product.tag && <span className="collection-product-tag">{product.tag}</span>}
                    <img
                      src={product.image?.startsWith('/') ? product.image : `/${product.image}`}
                      alt={product.name}
                      className="collection-product-img"
                      onError={(e) => { e.currentTarget.src = '/assets/hero.png' }}
                    />
                    <button
                      className="collection-wishlist-btn"
                      onClick={() => onAddToWishlist?.(product)}
                      aria-label="Add to wishlist"
                    >
                      <Heart
                        size={16}
                        fill={wishlist?.some((w) => w.id === product.id) ? '#ff4444' : 'none'}
                        color={wishlist?.some((w) => w.id === product.id) ? '#ff4444' : 'currentColor'}
                      />
                    </button>
                  </div>
                  <div className="collection-product-info">
                    <p className="collection-product-brand">{product.brand}</p>
                    <h3 className="collection-product-name">{product.name}</h3>
                    {product.compatible && (
                      <p className="collection-product-compat">Fits: {product.compatible}</p>
                    )}
                    <div className="collection-product-footer">
                      <div className="collection-product-price">
                        <span className="price-main">{product.price}</span>
                        {product.originalPrice && (
                          <span className="price-original">{product.originalPrice}</span>
                        )}
                      </div>
                      <span className={`collection-stock-badge ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}`}>
                        {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </div>
                    <div className="collection-product-actions">
                      <button
                        className="button button-primary collection-add-btn"
                        onClick={() => onAddToCart?.(product)}
                        disabled={product.stock === 0}
                      >
                        <ShoppingBag size={14} />
                        Add to Cart
                      </button>
                      <button className="button button-secondary collection-buy-btn">
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
