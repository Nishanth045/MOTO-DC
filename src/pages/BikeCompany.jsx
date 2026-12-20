/**
 * BikeCompany.jsx — Throttlerz-inspired motorcycle model selection grid
 * Route: /bikes/:company
 */
import { useMemo, useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Search, X } from 'lucide-react'
import { bikeCompanies, partCategories } from '../data/bikeData.js'
import { getBikeBrand, getCategories } from '../lib/api.js'

export default function BikeCompany() {
  const { company: companyId } = useParams()
  const navigate = useNavigate()
  const [modelQuery, setModelQuery] = useState('')

  const fallbackCompany = bikeCompanies.find(
    (c) => c.id === companyId || c.name.toLowerCase().replace(/\s+/g, '-') === companyId
  )
  const [company, setCompany] = useState(fallbackCompany || null)
  const [categories, setCategories] = useState(partCategories)

  useEffect(() => {
    setModelQuery('')
    setCompany(fallbackCompany || null)
    getBikeBrand(companyId)
      .then((brandData) => {
        if (brandData && Array.isArray(brandData.models)) {
          setCompany(brandData)
        }
      })
      .catch(() => {})
    getCategories()
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) setCategories(cats)
      })
      .catch(() => {})
  }, [companyId])

  const filteredModels = useMemo(() => {
    if (!company) return []
    const q = modelQuery.trim().toLowerCase()
    if (!q) return company.models
    return company.models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    )
  }, [company, modelQuery])

  if (!company) {
    return (
      <div className="not-found-page">
        <div className="not-found-inner">
          <h1>Brand Not Found</h1>
          <p>We couldn&apos;t find the motorcycle brand &quot;{companyId}&quot;.</p>
          <Link to="/" className="button button-primary">Back to Home</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="bike-company-page">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="breadcrumb-inner">
          <Link to="/" className="breadcrumb-link">Home</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <Link to="/#shop-by-bike" className="breadcrumb-link">Bikes</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <span className="breadcrumb-current">{company.name}</span>
        </div>
      </div>

      {/* Company Hero Banner */}
      <div className="company-hero-banner">
        <div className="company-hero-inner">
          <div className="company-hero-content">
            <img
              src={company.logo}
              alt={company.name}
              className="company-hero-logo"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
            <div>
              <span className="company-hero-kicker">Shop By Motorcycle</span>
              <h1 className="company-hero-title">{company.name}</h1>
              <p className="company-hero-subtitle">
                {company.models.length} Models Supported · Select your motorcycle to view compatible parts
              </p>
            </div>
          </div>
          <div className="company-hero-stat-pill">
            <span className="company-hero-stat-count">{company.models.length}</span>
            <span className="company-hero-stat-label">Models</span>
          </div>
        </div>
      </div>

      {/* Models Grid + Search Bar */}
      <div className="company-models-section">
        <div className="company-models-toolbar">
          <div className="company-models-heading-group">
            <h2 className="company-models-title">SELECT YOUR {company.name.toUpperCase()} MODEL</h2>
            <p className="company-models-sub">
              Showing {filteredModels.length} of {company.models.length} models · Click a motorcycle to browse compatible parts
            </p>
          </div>

          <div className="company-model-search-box">
            <Search size={17} className="company-model-search-icon" aria-hidden="true" />
            <input
              type="search"
              value={modelQuery}
              onChange={(e) => setModelQuery(e.target.value)}
              placeholder={`Search ${company.name} models...`}
              aria-label={`Search ${company.name} models`}
              className="company-model-search-input"
            />
            {modelQuery && (
              <button
                type="button"
                className="company-model-search-clear"
                onClick={() => setModelQuery('')}
                aria-label="Clear model search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {filteredModels.length === 0 ? (
          <div className="company-models-empty">
            <h3>No matching {company.name} models found</h3>
            <p>No models matched &quot;{modelQuery}&quot;.</p>
            <button
              type="button"
              className="company-models-reset-btn"
              onClick={() => setModelQuery('')}
            >
              Show All {company.models.length} Models
            </button>
          </div>
        ) : (
          <div className="company-models-grid">
            {filteredModels.map((model) => (
              <button
                key={model.id}
                type="button"
                className="model-card"
                onClick={() => navigate(`/bikes/${company.id}/${model.id}`)}
              >
                <div className="model-card-img-wrap">
                  <img
                    src={model.image}
                    alt={`${company.name} ${model.name}`}
                    className="model-card-img"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null
                      e.currentTarget.src = '/images/bikes/placeholder.webp'
                    }}
                  />
                  {model.hasVerifiedImage === false && (
                    <span className="model-card-placeholder-badge">Studio Photo Pending</span>
                  )}
                  <div className="model-card-overlay">
                    <span className="model-card-cta">
                      View Parts <ChevronRight size={14} />
                    </span>
                  </div>
                </div>
                <div className="model-card-info">
                  <p className="model-card-brand">{company.name}</p>
                  <h3 className="model-card-name">{model.name}</h3>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Browse by Part Category for this brand */}
      <section className="company-parts-section" aria-labelledby="company-parts-heading">
        <div className="company-parts-header">
          <div>
            <span className="company-parts-kicker">Verified Fitment Categories</span>
            <h2 id="company-parts-heading" className="company-parts-title">
              BROWSE ALL {company.name.toUpperCase()} PARTS
            </h2>
          </div>
          <p className="company-parts-sub">
            {categories.length} specialized categories compatible with {company.name} motorcycles
          </p>
        </div>

        <div className="company-parts-grid">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/collections/${cat.slug}?brand=${company.id}`}
              className="company-part-card"
            >
              <div className="company-part-thumb">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="company-part-thumb-img"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = '/images/bikes/placeholder.webp'
                  }}
                />
              </div>
              <span className="company-part-name">{cat.name}</span>
              <span className="company-part-arrow-wrap" aria-hidden="true">
                <ChevronRight size={16} className="company-part-arrow" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
