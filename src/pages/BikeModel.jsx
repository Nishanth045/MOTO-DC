/**
 * BikeModel.jsx — Compatible parts hub for a specific bike model
 * Route: /bikes/:company/:model
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import { ChevronRight, ShoppingBag, Heart, Search, ShieldCheck, AlertCircle, RotateCcw } from 'lucide-react'
import { bikeCompanies, partCategories } from '../data/bikeData.js'
import { getProducts } from '../lib/api.js'
import { formatProductRecord, getSingleVariant, hasMultipleVariants } from '../lib/productFormat.js'
import { setSelectedBike } from '../lib/selectedBike.js'

const PAGE_SIZE = 24
const DEFAULT_YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']

function normalizeToken(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function getMatchedFitmentLabel(product, companyName, modelName) {
  if (!product) return ''
  if (product.fitmentType === 'UNIVERSAL') return 'Universal Fit'
  const entries = Array.isArray(product.compatibleBikes) ? product.compatibleBikes : []
  const reqC = normalizeToken(companyName)
  const reqM = normalizeToken(modelName)
  const exact = entries.find(
    (b) => normalizeToken(b.company) === reqC && normalizeToken(b.model) === reqM
  )
  if (!exact) return product.compatible || ''
  const yr =
    exact.yearFrom || exact.yearTo
      ? `${exact.yearFrom || 'All'}–${exact.yearTo || 'Present'}`
      : ''
  return [exact.notes || 'Direct Fit', exact.variant, yr].filter(Boolean).join(' · ')
}

export default function BikeModel({ onAddToCart, onBuyNow, onAddToWishlist, onSelectProduct, wishlist = [] }) {
  const { company: companyId, model: modelId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(() => Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1))
  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [activeCategory, setActiveCategory] = useState(() => searchParams.get('category') || null)
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '')
  const [sortBy, setSortBy] = useState(() => searchParams.get('sort') || 'newest')
  const [minPrice, setMinPrice] = useState(() => searchParams.get('minPrice') || '')
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get('maxPrice') || '')
  const [selectedYear, setSelectedYear] = useState(() => searchParams.get('year') || '')
  const [selectedVariant, setSelectedVariant] = useState(() => searchParams.get('variant') || '')

  const requestSeq = useRef(0)

  const company = bikeCompanies.find(
    (c) => c.id === companyId || c.name.toLowerCase().replace(/\s+/g, '-') === companyId
  )
  const model = company?.models.find(
    (m) => m.id === modelId || m.name.toLowerCase().replace(/\s+/g, '-') === modelId
  )

  useEffect(() => {
    setSelectedYear(searchParams.get('year') || '')
    setSelectedVariant(searchParams.get('variant') || '')
    setActiveCategory(searchParams.get('category') || null)
    setSearchQuery(searchParams.get('search') || '')
    setSortBy(searchParams.get('sort') || 'newest')
    setMinPrice(searchParams.get('minPrice') || '')
    setMaxPrice(searchParams.get('maxPrice') || '')
    setPage(Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1))
  }, [companyId, modelId, searchParams])

  // Save selected motorcycle context cleanly so Search / Engine Parts / Lighting reuse it
  useEffect(() => {
    if (!company || !model) return
    setSelectedBike({
      companyId: company.id,
      company: company.name,
      modelId: model.id,
      model: model.name,
      year: selectedYear || '',
    })
  }, [company, model, selectedYear])

  const updateUrlParam = useCallback((patch) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, val] of Object.entries(patch)) {
      if (val === null || val === undefined || val === '' || (key === 'page' && Number(val) <= 1) || (key === 'sort' && val === 'newest')) {
        next.delete(key)
      } else {
        next.set(key, String(val))
      }
    }
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const loadCompatibleParts = useCallback(async () => {
    if (!company || !model) return
    const seq = ++requestSeq.current
    setLoading(true)
    setError('')

    try {
      const params = {
        company: company.name,
        model: model.name,
        year: selectedYear || undefined,
        variant: selectedVariant || undefined,
        category: activeCategory || undefined,
        search: searchQuery.trim() || undefined,
        sort: sortBy,
        page,
        limit: PAGE_SIZE,
      }
      if (minPrice !== '' && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0) {
        params.minPrice = Number(minPrice)
      }
      if (maxPrice !== '' && Number.isFinite(Number(maxPrice)) && Number(maxPrice) >= 0) {
        params.maxPrice = Number(maxPrice)
      }

      const result = await getProducts(params)
      if (seq !== requestSeq.current) return

      const rawItems = Array.isArray(result?.items) ? result.items : []
      const bikeCtx = { company: company.name, model: model.name, year: selectedYear }
      const formatted = rawItems.map((item) => formatProductRecord(item, bikeCtx))

      setProducts(formatted)
      setTotal(Number(result?.total ?? formatted.length))
      setTotalPages(Math.max(1, Number(result?.totalPages ?? 1)))
      setHasLoaded(true)
    } catch (err) {
      if (seq !== requestSeq.current) return
      setError(err?.message || 'Unable to load compatible parts right now.')
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false)
      }
    }
  }, [company, model, activeCategory, selectedYear, selectedVariant, searchQuery, sortBy, minPrice, maxPrice, page])

  useEffect(() => {
    loadCompatibleParts()
  }, [loadCompatibleParts])

  const availableVariants = useMemo(() => {
    if (!company || !model) return []
    const set = new Set()
    const reqCompany = normalizeToken(company.name)
    const reqModel = normalizeToken(model.name)

    for (const p of products) {
      if (!Array.isArray(p.compatibleBikes)) continue
      for (const b of p.compatibleBikes) {
        if (normalizeToken(b.company) !== reqCompany || normalizeToken(b.model) !== reqModel) continue
        if (b.variant) set.add(String(b.variant).trim())
        if (Array.isArray(b.variants)) {
          b.variants.forEach((v) => set.add(String(v).trim()))
        }
      }
    }
    if (selectedVariant) set.add(selectedVariant)
    return Array.from(set)
  }, [products, company, model, selectedVariant])

  const handleYearChange = (val) => {
    setSelectedYear(val)
    const next = new URLSearchParams(searchParams)
    if (val) next.set('year', val)
    else next.delete('year')
    setSearchParams(next, { replace: true })
  }

  const handleVariantChange = (val) => {
    setSelectedVariant(val)
    const next = new URLSearchParams(searchParams)
    if (val) next.set('variant', val)
    else next.delete('variant')
    setSearchParams(next, { replace: true })
  }

  if (!company || !model) {
    return (
      <div className="not-found-page">
        <div className="not-found-inner">
          <h1>Model Not Found</h1>
          <p>We couldn&apos;t find &quot;{modelId}&quot; under &quot;{companyId}&quot;.</p>
          <Link to="/" className="button button-primary">Back to Home</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="bike-model-page">
      <div className="breadcrumb-bar">
        <div className="breadcrumb-inner">
          <Link to="/" className="breadcrumb-link">Home</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <Link to="/#shop-by-bike" className="breadcrumb-link">Bikes</Link>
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

      <div className="model-hero-banner">
        <div className="company-hero-inner">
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
                {loading
                  ? 'Checking stored compatibility...'
                  : error
                    ? 'Could not retrieve compatible catalog'
                    : `${total} Compatible Parts Found`}
              </p>
              <div className="model-fitment-filters">
                <label className="model-fitment-field">
                  <span>Year</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => handleYearChange(e.target.value)}
                    aria-label="Filter compatible parts by model year"
                  >
                    <option value="">All Years</option>
                    {DEFAULT_YEARS.map((yr) => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </label>

                {availableVariants.length > 0 && (
                  <label className="model-fitment-field">
                    <span>Variant</span>
                    <select
                      value={selectedVariant}
                      onChange={(e) => handleVariantChange(e.target.value)}
                      aria-label="Filter compatible parts by variant"
                    >
                      <option value="">All Variants</option>
                      {availableVariants.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}

                <span className="model-fitment-verified-pill">
                  <ShieldCheck size={14} /> Filtered by Stored Fitment
                </span>
              </div>
            </div>
          </div>

          <img
            src={model.image}
            alt={`${company.name} ${model.name}`}
            className="model-hero-bike-img"
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = '/images/bikes/placeholder.webp'
            }}
          />
        </div>
      </div>

      <div className="model-category-pills-wrap">
        <div className="model-category-pills">
          <button
            type="button"
            className={`model-cat-pill ${!activeCategory ? 'is-active' : ''}`}
            onClick={() => { setActiveCategory(null); setPage(1); updateUrlParam({ category: '', page: 1 }) }}
          >
            All Parts
          </button>
          {partCategories.map((cat) => (
            <button
              type="button"
              key={cat.slug}
              className={`model-cat-pill ${activeCategory === cat.slug ? 'is-active' : ''}`}
              onClick={() => { setActiveCategory(cat.slug); setPage(1); updateUrlParam({ category: cat.slug, page: 1 }) }}
            >
              <img src={cat.image} alt={cat.name} className="pill-part-icon-img" />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="model-main-content">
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

        <div className="model-products-section">
          <div className="model-products-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <h2 className="model-products-title">
              {activeCategory
                ? `${partCategories.find((c) => c.slug === activeCategory)?.name} for ${model.name}`
                : `Compatible Parts for ${company.name} ${model.name}`}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
              <div className="model-search-wrap">
                <Search size={14} />
                <input
                  type="search"
                  placeholder="Search compatible parts..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); updateUrlParam({ search: e.target.value, page: 1 }) }}
                  className="model-search-input"
                />
              </div>
              <input
                type="number"
                min="0"
                placeholder="Min ₹"
                value={minPrice}
                onChange={(e) => { setMinPrice(e.target.value); setPage(1); updateUrlParam({ minPrice: e.target.value, page: 1 }) }}
                className="filter-price-input"
                style={{ width: '90px' }}
              />
              <input
                type="number"
                min="0"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => { setMaxPrice(e.target.value); setPage(1); updateUrlParam({ maxPrice: e.target.value, page: 1 }) }}
                className="filter-price-input"
                style={{ width: '90px' }}
              />
              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value); setPage(1); updateUrlParam({ sort: e.target.value, page: 1 }) }}
                aria-label="Sort compatible parts"
              >
                <option value="newest">Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="collection-loading">
              {[...Array(4)].map((_, i) => <div key={i} className="product-card-skeleton" />)}
            </div>
          ) : error ? (
            <div className="collection-empty" role="alert">
              <div className="collection-empty-icon">
                <AlertCircle size={36} color="#D62828" style={{ margin: '0 auto' }} />
              </div>
              <h3>Could not load compatible parts</h3>
              <p>{error}</p>
              <button type="button" className="button button-primary" onClick={loadCompatibleParts}>
                <RotateCcw size={15} /> Retry
              </button>
            </div>
          ) : hasLoaded && products.length === 0 ? (
            <div className="collection-empty">
              <div className="collection-empty-icon">🔧</div>
              <h3>No compatible parts found</h3>
              <p>
                We only show parts with stored compatibility for {company.name} {model.name}
                {selectedYear ? ` (${selectedYear})` : ''}
                {selectedVariant ? ` · ${selectedVariant}` : ''}.{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setActiveCategory(null)
                    setSearchQuery('')
                    setMinPrice('')
                    setMaxPrice('')
                    setSelectedYear('')
                    setSelectedVariant('')
                    setPage(1)
                    setSearchParams({}, { replace: true })
                  }}
                >
                  Reset filters
                </button>
              </p>
            </div>
          ) : (
            <>
              <div className="collection-product-grid">
                {products.map((product) => {
                  const fitmentLabel = getMatchedFitmentLabel(product, company.name, model.name)
                  return (
                    <div key={product.id} className="collection-product-card">
                      <div className="collection-product-img-wrap">
                        {product.tag && <span className="collection-product-tag">{product.tag}</span>}
                        <img
                          src={product.image?.startsWith('/') ? product.image : `/${product.image}`}
                          alt={product.name}
                          className="collection-product-img"
                          onError={(e) => { e.currentTarget.src = '/motodc_racing.jpg' }}
                        />
                        <button
                          type="button"
                          className="collection-wishlist-btn"
                          onClick={() => onAddToWishlist?.(product)}
                        >
                          <Heart
                            size={16}
                            fill={wishlist?.some((w) => (typeof w === 'string' ? w === product.id : w.id === product.id)) ? '#D62828' : 'none'}
                            color={wishlist?.some((w) => (typeof w === 'string' ? w === product.id : w.id === product.id)) ? '#D62828' : 'currentColor'}
                          />
                        </button>
                      </div>
                      <div className="collection-product-info">
                        <p className="collection-product-brand">{product.brand}</p>
                        <h3 className="collection-product-name">{product.name}</h3>
                        {fitmentLabel && (
                          <p className="collection-product-compat">{fitmentLabel}</p>
                        )}
                        <div className="collection-product-footer">
                          <span className="price-main">{product.price}</span>
                          <span className={`collection-stock-badge ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}`}>
                            {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </div>
                        <div className="collection-product-actions">
                          <button
                            type="button"
                            className="button button-primary collection-add-btn"
                            onClick={() => {
                              if (hasMultipleVariants(product)) {
                                onSelectProduct?.(product)
                              } else {
                                onAddToCart?.(product, getSingleVariant(product))
                              }
                            }}
                            disabled={!product.isPurchasable}
                          >
                            <ShoppingBag size={14} />
                            {product.ctaLabel || 'Add to cart'}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary collection-buy-btn"
                            disabled={!product.isPurchasable}
                            onClick={() => {
                              if (hasMultipleVariants(product)) {
                                onSelectProduct?.(product)
                              } else if (onBuyNow) {
                                onBuyNow(product, getSingleVariant(product))
                              } else {
                                onAddToCart?.(product, getSingleVariant(product))
                              }
                            }}
                          >
                            {hasMultipleVariants(product) ? 'View Options' : 'Buy Now'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page <= 1}
                    onClick={() => {
                      const nextP = Math.max(1, page - 1)
                      setPage(nextP)
                      updateUrlParam({ page: nextP })
                    }}
                  >
                    Previous
                  </button>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#142D4E' }}>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page >= totalPages}
                    onClick={() => {
                      const nextP = Math.min(totalPages, page + 1)
                      setPage(nextP)
                      updateUrlParam({ page: nextP })
                    }}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
