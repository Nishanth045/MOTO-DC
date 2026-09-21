/**
 * BikeModel.jsx — Compatible parts hub for a specific bike model
 * Route: /bikes/:company/:model
 */
import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ChevronRight, ShoppingBag, Heart, Search } from 'lucide-react'
import { bikeCompanies, partCategories } from '../data/bikeData.js'
import { getProducts } from '../lib/api.js'

export default function BikeModel({ onAddToCart, onAddToWishlist, wishlist = [] }) {
  const { company: companyId, model: modelId } = useParams()
  const navigate = useNavigate()

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  const company = bikeCompanies.find(
    (c) => c.id === companyId || c.name.toLowerCase().replace(/\s+/g, '-') === companyId
  )
  const model = company?.models.find(
    (m) => m.id === modelId || m.name.toLowerCase().replace(/\s+/g, '-') === modelId
  )

  useEffect(() => {
    if (!company || !model) return
    setLoading(true)
    getProducts({ company: company.name, model: model.name, category: activeCategory || undefined })
      .then((result) => {
        const items = Array.isArray(result?.items)
          ? result.items.map((item) => ({
              ...item,
              price: typeof item.price === 'number' ? `₹${item.price.toLocaleString('en-IN')}` : item.price,
            }))
          : []
        setProducts(items)
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false))
  }, [company, model, activeCategory])

  if (!company || !model) {
    return (
      <div className="not-found-page">
        <div className="not-found-inner">
          <div style={{ fontSize: '4rem' }}>🏍️</div>
          <h1>Model Not Found</h1>
          <p>We couldn't find "{modelId}" under "{companyId}".</p>
          <Link to="/" className="button button-primary">Back to Home</Link>
        </div>
      </div>
    )
  }

  const filteredProducts = searchQuery
    ? products.filter((p) =>
        `${p.name} ${p.brand}`.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : products

  return (
    <div className="bike-model-page">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="breadcrumb-inner">
          <Link to="/" className="breadcrumb-link">Home</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <span className="breadcrumb-link">Bikes</span>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <Link to={`/bikes/${company.id}`} className="breadcrumb-link">{company.name}</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <span className="breadcrumb-current">{model.name}</span>
          {activeCategory && (
            <>
              <ChevronRight size={14} className="breadcrumb-sep" />
              <span className="breadcrumb-current">
                {partCategories.find((c) => c.slug === activeCategory)?.name}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Model Hero */}
      <div className="model-hero-banner">
        <div className="model-hero-content">
          <img
            src={company.logo}
            alt={company.name}
            className="model-hero-company-logo"
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
          <div className="model-hero-text">
            <p className="model-hero-brand">{company.name}</p>
            <h1 className="model-hero-title">{model.name}</h1>
            <p className="model-hero-sub">
              {loading ? '...' : `${products.length} Compatible Parts Found`}
            </p>
          </div>
        </div>
        <img
          src={model.image}
          alt={model.name}
          className="model-hero-bike-img"
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />
        <div className="model-hero-glow" style={{ background: `radial-gradient(circle at right, ${company.color}18 0%, transparent 60%)` }} />
      </div>

      {/* Part Category Pills */}
      <div className="model-category-pills-wrap">
        <div className="model-category-pills">
          <button
            className={`model-cat-pill ${!activeCategory ? 'is-active' : ''}`}
            onClick={() => setActiveCategory(null)}
          >
            All Parts
          </button>
          {partCategories.map((cat) => (
            <button
              key={cat.slug}
              className={`model-cat-pill ${activeCategory === cat.slug ? 'is-active' : ''}`}
              onClick={() => setActiveCategory(cat.slug)}
            >
              <img src={cat.image} alt={cat.name} className="pill-part-icon-img" />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="model-main-content">
        {/* Category quick-links */}
        <div className="model-category-grid">
          <h2 className="model-category-grid-title">Browse by Part Type</h2>
          <div className="model-category-cards">
            {partCategories.map((cat) => (
              <Link
                key={cat.slug}
                to={`/collections/${cat.slug}?brand=${company.id}&model=${encodeURIComponent(model.name)}`}
                className="model-cat-card"
              >
                <div className="company-part-thumb">
                  <img src={cat.image} alt={cat.name} className="company-part-thumb-img" />
                </div>
                <span className="model-cat-card-name">{cat.name}</span>
                <ChevronRight size={13} />
              </Link>
            ))}
          </div>
        </div>

        {/* Products Section */}
        <div className="model-products-section">
          <div className="model-products-header">
            <h2 className="model-products-title">
              {activeCategory
                ? `${partCategories.find((c) => c.slug === activeCategory)?.name} for ${model.name}`
                : `All Parts for ${company.name} ${model.name}`}
            </h2>
            <div className="model-search-wrap">
              <Search size={14} />
              <input
                type="search"
                placeholder="Search parts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="model-search-input"
              />
            </div>
          </div>

          {loading ? (
            <div className="collection-loading">
              {[...Array(4)].map((_, i) => <div key={i} className="product-card-skeleton" />)}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="collection-empty">
              <div className="collection-empty-icon">🔧</div>
              <h3>No compatible parts found</h3>
              <p>
                We're continuously adding parts for {company.name} {model.name}.{' '}
                <button
                  className="link-btn"
                  onClick={() => { setActiveCategory(null); setSearchQuery('') }}
                >
                  View all parts
                </button>
              </p>
            </div>
          ) : (
            <div className="collection-product-grid">
              {filteredProducts.map((product) => (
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
                    <div className="collection-product-footer">
                      <span className="price-main">{product.price}</span>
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
        </div>
      </div>
    </div>
  )
}
