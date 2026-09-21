/**
 * BikeCompany.jsx — Premium model selection grid
 * Route: /bikes/:company
 */
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Bike } from 'lucide-react'
import { bikeCompanies, partCategories } from '../data/bikeData.js'

export default function BikeCompany() {
  const { company: companyId } = useParams()
  const navigate = useNavigate()

  const company = bikeCompanies.find(
    (c) => c.id === companyId || c.name.toLowerCase().replace(/\s+/g, '-') === companyId
  )

  if (!company) {
    return (
      <div className="not-found-page">
        <div className="not-found-inner">
          <div style={{ fontSize: '4rem' }}>🏍️</div>
          <h1>Brand Not Found</h1>
          <p>We couldn't find the motorcycle brand "{companyId}".</p>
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
          <span className="breadcrumb-link">Bikes</span>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <span className="breadcrumb-current">{company.name}</span>
        </div>
      </div>

      {/* Company Hero Banner */}
      <div className="company-hero-banner">
        <div className="company-hero-content">
          <img
            src={company.logo}
            alt={company.name}
            className="company-hero-logo"
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
          <div>
            <h1 className="company-hero-title">{company.name}</h1>
            <p className="company-hero-subtitle">
              {company.modelsCount} Models Available · Select your model to find compatible parts
            </p>
          </div>
        </div>
        <div className="company-hero-glow" style={{ background: `radial-gradient(circle, ${company.color}22 0%, transparent 70%)` }} />
      </div>

      {/* Models Grid */}
      <div className="company-models-section">
        <div className="company-models-header">
          <h2 className="company-models-title">SELECT YOUR MODEL</h2>
          <p className="company-models-sub">Click your model to browse compatible parts</p>
        </div>
        <div className="company-models-grid">
          {company.models.map((model) => (
            <button
              key={model.id}
              className="model-card"
              onClick={() => navigate(`/bikes/${company.id}/${model.id}`)}
            >
              <div className="model-card-img-wrap">
                <img
                  src={model.image}
                  alt={model.name}
                  className="model-card-img"
                  onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `/brands/${company.id}.jpg` }}
                />
                <div className="model-card-overlay">
                  <span className="model-card-cta">View Parts <ChevronRight size={14} /></span>
                </div>
              </div>
              <div className="model-card-info">
                <h3 className="model-card-name">{model.name}</h3>
                <p className="model-card-brand">{company.name}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Browse by Part Category for this brand */}
      <div className="company-parts-section">
        <h2 className="company-parts-title">BROWSE ALL {company.name.toUpperCase()} PARTS</h2>
        <div className="company-parts-grid">
          {partCategories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/collections/${cat.slug}?brand=${company.id}`}
              className="company-part-card"
            >
              <div className="company-part-thumb">
                <img src={cat.image} alt={cat.name} className="company-part-thumb-img" />
              </div>
              <span className="company-part-name">{cat.name}</span>
              <ChevronRight size={14} className="company-part-arrow" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
