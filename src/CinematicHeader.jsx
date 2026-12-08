import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  BIKE_EXEMPT_CATEGORIES,
  clearSelectedBike,
  getSelectedBike,
  isStandAloneGearSearch,
  subscribeSelectedBike,
} from './lib/selectedBike.js'
import {
  ChevronDown,
  ChevronRight,
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  Menu,
  X,
  Bike,
  Wrench,
  ArrowRight,
  Phone,
  MessageSquare,
  Package,
  Shield,
  Lightbulb,
  Disc,
  Wind,
  Link2,
  Cog,
  Sliders,
  Flame,
  Zap,
} from 'lucide-react'
import { bikeCompanies, partCategories, parseSearchQuery } from './data/bikeData.js'

const SHOP_DESTINATIONS = [
  { slug: 'helmets', name: 'Helmets', subtitle: 'Filter by size, helmet type, brand & price' },
  { slug: 'tyres', name: 'Tyres', subtitle: 'Browse by tyre size (e.g. 90/90-17), position & tube type' },
  { slug: 'lighting', name: 'Lighting', subtitle: 'LED headlamps, fog lights, indicators & universal fit' },
  { slug: 'engine-parts', name: 'Engine Parts', subtitle: 'Filter by part type, bike make, model & year' },
]

const POPULAR_SEARCH_TAGS = [
  'air filter',
  'headlight',
  '90/90-17',
  'Helmets',
  'Brake Pads',
  'Royal Enfield',
  'Yamaha R15',
  'KTM Duke',
]

function resolveImg(product) {
  const raw = product?.image_url || product?.images?.[0]?.url || product?.image || ''
  if (!raw) return '/motodc_racing.jpg'
  if (raw.startsWith('http') || raw.startsWith('/')) return raw
  return `/${raw}`
}

function formatPrice(price) {
  if (typeof price === 'number') return `₹${price.toLocaleString('en-IN')}`
  return price || ''
}

export default function CinematicHeader({
  navigate,
  scrollTo,
  account,
  openAuth,
  signOut,
  wishlist = [],
  cart = [],
  setCartOpen,
  searchQuery = '',
  handleSearchChange,
  clearSearch,
  searchInputRef,
  updateFinder,
  catalog = [],
  onSelectProduct,
}) {
  const [activeMega, setActiveMega] = useState(null)
  const [searchFocused, setSearchFocused] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState('bikes')
  const [savedBike, setSavedBike] = useState(() => getSelectedBike())
  const searchBoxRef = useRef(null)
  const mobileSearchBoxRef = useRef(null)

  useEffect(() => {
    return subscribeSelectedBike((next) => setSavedBike(next))
  }, [])

  useEffect(() => {
    const onDocClick = (e) => {
      const inDesktop = searchBoxRef.current?.contains(e.target)
      const inMobile = mobileSearchBoxRef.current?.contains(e.target)
      if (!inDesktop && !inMobile) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  // Live product, bike & category suggestions
  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) {
      return {
        products: catalog.slice(0, 4),
        categories: partCategories.slice(0, 4),
        bikes: [],
      }
    }

    const matchedProducts = catalog
      .filter((p) =>
        `${p.name || ''} ${p.brand || ''} ${p.category || ''} ${p.compatible || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5)

    const matchedCategories = partCategories
      .filter((c) => `${c.name} ${c.desc}`.toLowerCase().includes(q))
      .slice(0, 3)

    const matchedBikes = []
    for (const company of bikeCompanies) {
      if (company.name.toLowerCase().includes(q)) {
        matchedBikes.push({
          type: 'brand',
          label: `${company.name} — All Models`,
          to: `/bikes/${company.id}`,
        })
      }
      for (const model of company.models) {
        if (`${company.name} ${model.name}`.toLowerCase().includes(q)) {
          matchedBikes.push({
            type: 'model',
            label: `${company.name} ${model.name}`,
            to: `/bikes/${company.id}/${model.id}`,
          })
        }
        if (matchedBikes.length >= 4) break
      }
      if (matchedBikes.length >= 4) break
    }

    return {
      products: matchedProducts,
      categories: matchedCategories,
      bikes: matchedBikes.slice(0, 4),
    }
  }, [searchQuery, catalog])

  const goToSection = (sectionId) => {
    setActiveMega(null)
    setMobileMenuOpen(false)
    if (scrollTo) {
      scrollTo(sectionId)
    } else {
      navigate('/')
    }
  }

  const goToRoute = (path) => {
    setActiveMega(null)
    setMobileMenuOpen(false)
    setSearchFocused(false)
    navigate(path)
  }

  const buildSearchDestination = (rawQuery) => {
    const raw = String(rawQuery || '').trim()
    if (!raw) return '/collections/all'
    const parsed = parseSearchQuery(raw)
    if (parsed.tyreSize) {
      return `/collections/tyres?tyreSize=${encodeURIComponent(parsed.tyreSize)}&search=${encodeURIComponent(raw)}`
    }
    const standaloneGear = isStandAloneGearSearch(raw) || BIKE_EXEMPT_CATEGORIES.has(parsed.category)
    const params = new URLSearchParams()
    params.set('search', raw)

    if (parsed.model) {
      if (parsed.companyId) params.set('brand', parsed.companyId)
      params.set('model', parsed.model)
      return `/collections/${parsed.category || 'all'}?${params.toString()}`
    }

    if (!standaloneGear && savedBike && (savedBike.companyId || savedBike.company)) {
      params.set('brand', savedBike.companyId || savedBike.company)
      if (savedBike.model) params.set('model', savedBike.model)
      if (savedBike.year) params.set('year', savedBike.year)
    }

    if (raw.toLowerCase() === 'helmets') return '/collections/helmets'
    return `/collections/all?${params.toString()}`
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setSearchFocused(false)
    const inputEl = e.currentTarget?.querySelector?.('input[type="search"]')
    const liveValue = typeof inputEl?.value === 'string' ? inputEl.value : searchQuery
    const raw = liveValue.trim()
    if (handleSearchChange) {
      handleSearchChange(liveValue)
    }
    goToRoute(buildSearchDestination(raw))
  }

  const renderSearchSuggestions = () => {
    if (!searchFocused) return null
    const hasQuery = searchQuery.trim().length > 0
    const hasAnyResult =
      suggestions.products.length > 0 ||
      suggestions.categories.length > 0 ||
      suggestions.bikes.length > 0

    return (
      <div className="mdc-search-dropdown" role="listbox" aria-label="Search suggestions">
        {!hasQuery && (
          <div>
            <p className="mdc-suggest-group-title">Popular Searches</p>
            <div className="mdc-suggest-chips">
              {POPULAR_SEARCH_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="mdc-suggest-chip"
                  onClick={() => {
                    setSearchFocused(false)
                    handleSearchChange?.(tag)
                    goToRoute(buildSearchDestination(tag))
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {suggestions.bikes.length > 0 && (
          <div>
            <p className="mdc-suggest-group-title">Matching Motorcycles</p>
            {suggestions.bikes.map((bike) => (
              <button
                key={bike.to}
                type="button"
                className="mdc-suggest-item"
                onClick={() => goToRoute(bike.to)}
              >
                <Bike size={18} color="#142D4E" />
                <div className="mdc-suggest-meta">
                  <span className="mdc-suggest-name">{bike.label}</span>
                  <span className="mdc-suggest-sub">View compatible parts</span>
                </div>
                <ChevronRight size={15} color="#D62828" />
              </button>
            ))}
          </div>
        )}

        {suggestions.categories.length > 0 && (
          <div>
            <p className="mdc-suggest-group-title">Part Categories</p>
            {suggestions.categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                className="mdc-suggest-item"
                onClick={() => goToRoute(`/collections/${cat.slug}`)}
              >
                <img src={cat.image} alt="" className="mdc-suggest-thumb" />
                <div className="mdc-suggest-meta">
                  <span className="mdc-suggest-name">{cat.name}</span>
                  <span className="mdc-suggest-sub">{cat.desc}</span>
                </div>
                <ChevronRight size={15} color="#142D4E" />
              </button>
            ))}
          </div>
        )}

        {suggestions.products.length > 0 && (
          <div>
            <p className="mdc-suggest-group-title">
              {hasQuery ? 'Matching Products' : 'Recommended Parts'}
            </p>
            {suggestions.products.map((product) => (
              <button
                key={product.id || product.name}
                type="button"
                className="mdc-suggest-item"
                onClick={() => {
                  setSearchFocused(false)
                  if (onSelectProduct) {
                    onSelectProduct(product)
                  } else {
                    goToSection('shop-parts')
                  }
                }}
              >
                <img
                  src={resolveImg(product)}
                  alt={product.name}
                  className="mdc-suggest-thumb"
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = '/motodc_racing.jpg'
                  }}
                />
                <div className="mdc-suggest-meta">
                  <span className="mdc-suggest-name">{product.name}</span>
                  <span className="mdc-suggest-sub">{product.brand}</span>
                </div>
                <span className="mdc-suggest-price">{formatPrice(product.price)}</span>
              </button>
            ))}
          </div>
        )}

        {hasQuery && !hasAnyResult && (
          <p style={{ margin: '0.5rem', fontSize: '0.85rem', color: '#334155' }}>
            No instant matches for &ldquo;{searchQuery}&rdquo;. Press Search to view full catalog results.
          </p>
        )}
      </div>
    )
  }

  return (
    <>
      {/* ── 1. Top Utility & Policy Bar (Navy Blue #142D4E) ── */}
      <div className="mdc-top-bar">
        <div className="mdc-top-bar-inner">
          <div className="mdc-top-contact">
            <a href="tel:+918667330747">
              <Phone size={12} /> +91 86673 30747
            </a>
            <span>Coimbatore Pitshop &bull; Mon–Sat 9 AM – 8 PM</span>
          </div>

          <div className="mdc-top-marquee" aria-label="Store Announcements">
            <div className="mdc-marquee-track">
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> Free Shipping Above ₹3,000
              </span>
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> Direct Bolt-On Fitment Guarantee
              </span>
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> Easy 7-Day Returns
              </span>
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> UPI, Cards &amp; COD Accepted
              </span>
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> Free Shipping Above ₹3,000
              </span>
              <span className="mdc-marquee-item">
                <span className="mdc-marquee-dot" /> Direct Bolt-On Fitment Guarantee
              </span>
            </div>
          </div>

          <div className="mdc-top-links">
            {savedBike && (savedBike.company || savedBike.model) && (
              <span
                className="mdc-saved-bike-pill"
                title="Active saved motorcycle for Engine Parts, Lighting & search"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: '#1E293B',
                  color: '#FFFFFF',
                  padding: '0.18rem 0.55rem',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                <Bike size={12} color="#F87171" />
                <span>
                  {[savedBike.company, savedBike.model, savedBike.year].filter(Boolean).join(' ')}
                </span>
                <button
                  type="button"
                  onClick={() => clearSelectedBike()}
                  aria-label="Clear saved motorcycle"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#CBD5E1',
                    cursor: 'pointer',
                    padding: 0,
                    lineHeight: 1,
                    display: 'inline-flex',
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            )}
            <button
              type="button"
              className="mdc-top-link-btn"
              onClick={() => goToSection('services')}
            >
              Pitshop Support
            </button>
            <a
              href="https://wa.me/918667330747"
              target="_blank"
              rel="noopener noreferrer"
              className="mdc-top-link-btn"
            >
              <MessageSquare size={12} /> WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* ── Sticky Main Header + Mega Menu Navbar ── */}
      <header className="mdc-header-sticky" onMouseLeave={() => setActiveMega(null)}>
        <div className="mdc-header-main">
          {/* Logo */}
          <button
            type="button"
            className="mdc-brand-logo"
            onClick={() => goToRoute('/')}
            aria-label="MOTO DC Home"
          >
            <img
              src="/motodc-symbol.png"
              alt="MOTO DC Emblem"
              className="mdc-brand-emblem"
            />
            <div className="mdc-brand-text-wrap">
              <div className="mdc-brand-wordmark">
                MOTO <span>DC</span>
              </div>
              <span className="mdc-brand-sub">Performance Pitshop</span>
            </div>
          </button>

          {/* 2. Large Search Bar with Product Suggestions */}
          <div className="mdc-search-wrap" ref={searchBoxRef}>
            <form className="mdc-search-form" onSubmit={handleSearchSubmit}>
              <Search size={18} className="mdc-search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                className="mdc-search-input"
                placeholder="Search motorcycle parts, brands, or bike models (e.g. R15 brake pads)..."
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchFocused(true)
                  handleSearchChange?.(e.target.value)
                }}
                aria-label="Search motorcycle parts and accessories"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="mdc-search-clear"
                  onClick={() => clearSearch?.()}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
              <button type="submit" className="mdc-search-submit">
                Search
              </button>
            </form>
            {renderSearchSuggestions()}
          </div>

          {/* Right Utility Actions */}
          <div className="mdc-header-actions">
            {account ? (
              <button
                type="button"
                className="mdc-action-btn"
                onClick={signOut}
                title={`Signed in as ${account.name || account.email} (click to sign out)`}
                aria-label="Sign out"
              >
                <UserRound size={17} />
                <span className="mdc-action-label">{account.name || 'Rider'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="mdc-action-btn"
                onClick={() => openAuth?.('login')}
                aria-label="Account login"
              >
                <UserRound size={17} />
                <span className="mdc-action-label">Login</span>
              </button>
            )}

            <button
              type="button"
              className="mdc-action-btn"
              onClick={() => navigate('/orders')}
              title="Track & View Orders"
              aria-label="Track orders"
            >
              <Package size={17} />
              <span className="mdc-action-label">Orders</span>
            </button>

            <button
              type="button"
              className="mdc-action-btn mdc-action-icon-only"
              onClick={() => goToSection('shop-parts')}
              aria-label={`Wishlist, ${wishlist.length} saved`}
              title="Saved Wishlist"
            >
              <Heart
                size={18}
                fill={wishlist.length > 0 ? '#D62828' : 'none'}
                color={wishlist.length > 0 ? '#D62828' : '#142D4E'}
              />
              {wishlist.length > 0 && (
                <span className="mdc-badge-count">{wishlist.length}</span>
              )}
            </button>

            <button
              type="button"
              className="mdc-cart-btn"
              onClick={() => setCartOpen?.(true)}
              aria-label={`Open shopping cart with ${cart.length} items`}
            >
              <ShoppingBag size={17} />
              <span className="mdc-action-label">Cart</span>
              <b>{cart.length}</b>
            </button>

            <button
              type="button"
              className="mdc-mobile-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="mdc-mobile-search-bar" ref={mobileSearchBoxRef}>
          <div className="mdc-search-wrap" style={{ maxWidth: '100%' }}>
            <form className="mdc-search-form" onSubmit={handleSearchSubmit}>
              <Search size={17} className="mdc-search-icon" />
              <input
                type="search"
                className="mdc-search-input"
                placeholder="Search parts, bikes, or categories..."
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchFocused(true)
                  handleSearchChange?.(e.target.value)
                }}
                aria-label="Search parts on mobile"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="mdc-search-clear"
                  onClick={() => clearSearch?.()}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <button type="submit" className="mdc-search-submit" style={{ padding: '0.55rem 0.9rem' }}>
                Go
              </button>
            </form>
            {renderSearchSuggestions()}
          </div>
        </div>

        {/* 3. Navigation Bar with Mega Menus */}
        <nav className="mdc-navbar" aria-label="Main Catalog Navigation">
          <div className="mdc-navbar-inner">
            <div className="mdc-nav-list">
              <div
                className={`mdc-nav-item ${activeMega === 'shop' ? 'is-open' : ''}`}
                onMouseEnter={() => setActiveMega('shop')}
              >
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('categories')}
                >
                  Shop
                  <ChevronDown size={14} />
                </button>
              </div>

              <div
                className={`mdc-nav-item ${activeMega === 'bikes' ? 'is-open' : ''}`}
                onMouseEnter={() => setActiveMega('bikes')}
              >
                <button
                  type="button"
                  className="mdc-nav-trigger is-highlight"
                  onClick={() => goToSection('find-parts')}
                >
                  <Bike size={15} />
                  Shop By Bike
                  <ChevronDown size={14} />
                </button>
              </div>

              <div
                className={`mdc-nav-item ${activeMega === 'parts' ? 'is-open' : ''}`}
                onMouseEnter={() => setActiveMega('parts')}
              >
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('categories')}
                >
                  Motorcycle Parts
                  <ChevronDown size={14} />
                </button>
              </div>

              <div
                className={`mdc-nav-item ${activeMega === 'accessories' ? 'is-open' : ''}`}
                onMouseEnter={() => setActiveMega('accessories')}
              >
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('trending-accessories')}
                >
                  Accessories &amp; Lighting
                  <ChevronDown size={14} />
                </button>
              </div>

              <div className="mdc-nav-item" onMouseEnter={() => setActiveMega(null)}>
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('brands')}
                >
                  Brands
                </button>
              </div>

              <div className="mdc-nav-item" onMouseEnter={() => setActiveMega(null)}>
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('shop-parts')}
                >
                  Best Sellers
                </button>
              </div>

              <div className="mdc-nav-item" onMouseEnter={() => setActiveMega(null)}>
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('new-arrivals')}
                >
                  New Arrivals
                </button>
              </div>

              <div className="mdc-nav-item" onMouseEnter={() => setActiveMega(null)}>
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('featured-offers')}
                >
                  Featured Offers
                </button>
              </div>

              <div className="mdc-nav-item" onMouseEnter={() => setActiveMega(null)}>
                <button
                  type="button"
                  className="mdc-nav-trigger"
                  onClick={() => goToSection('store')}
                >
                  Workshop
                </button>
              </div>
            </div>

            <button
              type="button"
              className="mdc-nav-right-cta"
              style={{ background: 'none', border: 'none', padding: 0 }}
              onClick={() => goToSection('services')}
            >
              <Wrench size={14} color="#D62828" />
              <span>Fitment Assistance</span>
            </button>
          </div>

          {/* ── Mega Menu: SHOP ── */}
          {activeMega === 'shop' && (
            <div className="mdc-mega-panel" onMouseLeave={() => setActiveMega(null)}>
              <div className="mdc-mega-inner">
                {SHOP_DESTINATIONS.map((item) => (
                  <div className="mdc-mega-col" key={item.slug}>
                    <h4>{item.name}</h4>
                    <p style={{ fontSize: '0.82rem', color: '#475569', margin: '0 0 0.75rem', lineHeight: 1.45 }}>
                      {item.subtitle}
                    </p>
                    <div className="mdc-mega-links">
                      <button
                        type="button"
                        className="mdc-mega-link"
                        onClick={() => goToRoute(`/collections/${item.slug}`)}
                      >
                        <span>Browse {item.name}</span>
                        <ChevronRight size={14} color="#D62828" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Mega Menu: SHOP BY BIKE ── */}
          {activeMega === 'bikes' && (
            <div className="mdc-mega-panel" onMouseLeave={() => setActiveMega(null)}>
              <div className="mdc-mega-inner">
                <div className="mdc-mega-col">
                  <h4>Popular Indian &amp; Street Marques</h4>
                  <div className="mdc-mega-links">
                    {['royal-enfield', 'yamaha', 'ktm', 'honda', 'bajaj', 'tvs'].map((id) => {
                      const comp = bikeCompanies.find((c) => c.id === id)
                      if (!comp) return null
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          className="mdc-mega-link"
                          onClick={() => goToRoute(`/bikes/${comp.id}`)}
                        >
                          <span>{comp.name}</span>
                          <ChevronRight size={14} />
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Performance &amp; Touring Marques</h4>
                  <div className="mdc-mega-links">
                    {['kawasaki', 'bmw-motorrad', 'triumph', 'ducati', 'aprilia', 'harley-davidson'].map((id) => {
                      const comp = bikeCompanies.find((c) => c.id === id)
                      if (!comp) return null
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          className="mdc-mega-link"
                          onClick={() => goToRoute(`/bikes/${comp.id}`)}
                        >
                          <span>{comp.name}</span>
                          <ChevronRight size={14} />
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Trending Motorcycle Models</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/royal-enfield/himalayan-450')}>
                      <span>Royal Enfield Himalayan 450</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/royal-enfield/classic-350')}>
                      <span>Royal Enfield Classic 350</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/yamaha/r15-v4')}>
                      <span>Yamaha R15 V4</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/ktm/duke-390')}>
                      <span>KTM Duke 390</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/honda/cb350')}>
                      <span>Honda CB350</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/bikes/triumph/speed-400')}>
                      <span>Triumph Speed 400</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-feature-card">
                  <img src="/motodc_touring.jpg" alt="Bike Fitment Selector" />
                  <div className="mdc-mega-feature-body">
                    <strong>Exact Fitment Selector</strong>
                    <p>Filter parts by your motorcycle brand, model, and year.</p>
                    <button
                      type="button"
                      className="button button-primary"
                      style={{ width: '100%', padding: '0.55rem 0.9rem', fontSize: '0.74rem' }}
                      onClick={() => {
                        updateFinder?.('company', 'Royal Enfield')
                        goToSection('find-parts')
                      }}
                    >
                      Launch Bike Selector <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Mega Menu: MOTORCYCLE PARTS ── */}
          {activeMega === 'parts' && (
            <div className="mdc-mega-panel" onMouseLeave={() => setActiveMega(null)}>
              <div className="mdc-mega-inner">
                <div className="mdc-mega-col">
                  <h4>Engine &amp; Intake</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/air-filters')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Wind size={15} color="#D62828" /> Air Filters</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/oil-filters')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Cog size={15} color="#D62828" /> Oil Filters &amp; Oils</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/engine-parts')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Wrench size={15} color="#D62828" /> Engine Internals</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/clutch-parts')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Cog size={15} color="#D62828" /> Clutch Kits &amp; Cables</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Braking, Chain &amp; Handling</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/brake-pads')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Disc size={15} color="#D62828" /> Sintered Brake Pads</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/chain-sprocket')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Link2 size={15} color="#D62828" /> Chain &amp; Sprocket Kits</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/suspension')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Sliders size={15} color="#D62828" /> Suspension &amp; Forks</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Exhaust &amp; Electrical</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/exhaust')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Flame size={15} color="#D62828" /> Performance Exhausts</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/electrical')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Zap size={15} color="#D62828" /> Electrical &amp; Ignition</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/lighting')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Lightbulb size={15} color="#D62828" /> Headlamps &amp; Fog Lights</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-feature-card">
                  <img src="/images/categories/brake-pads.webp" alt="Braking Systems" />
                  <div className="mdc-mega-feature-body">
                    <strong>Braking &amp; Control</strong>
                    <p>Sintered pads and precision hardware engineered for reliable stopping power.</p>
                    <button
                      type="button"
                      className="button button-navy"
                      style={{ width: '100%', padding: '0.55rem 0.9rem', fontSize: '0.74rem' }}
                      onClick={() => goToRoute('/collections/brake-pads')}
                    >
                      Browse Brake Parts <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Mega Menu: ACCESSORIES ── */}
          {activeMega === 'accessories' && (
            <div className="mdc-mega-panel" onMouseLeave={() => setActiveMega(null)}>
              <div className="mdc-mega-inner">
                <div className="mdc-mega-col">
                  <h4>Protection &amp; Controls</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/accessories')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Shield size={15} color="#D62828" /> Crash Guards &amp; Sliders</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/accessories')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Package size={15} color="#D62828" /> CNC Bar-End Mirrors</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Lighting &amp; Visibility</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/lighting')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Lightbulb size={15} color="#D62828" /> LED Headlamp Conversions</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/lighting')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}><Lightbulb size={15} color="#D62828" /> Auxiliary Fog Lamps</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-col">
                  <h4>Touring &amp; Maintenance</h4>
                  <div className="mdc-mega-links">
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/accessories')}>
                      <span>Tubeless Puncture Kits</span>
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" className="mdc-mega-link" onClick={() => goToRoute('/collections/exhaust')}>
                      <span>Slip-On Exhausts</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="mdc-mega-feature-card">
                  <img src="/motodc_armor.jpg" alt="Accessories Showcase" />
                  <div className="mdc-mega-feature-body">
                    <strong>Trending Accessories</strong>
                    <p>Upgrade ergonomics, highway visibility, and machine protection.</p>
                    <button
                      type="button"
                      className="button button-primary"
                      style={{ width: '100%', padding: '0.55rem 0.9rem', fontSize: '0.74rem' }}
                      onClick={() => goToRoute('/collections/accessories')}
                    >
                      Explore Accessories <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </nav>
      </header>

      {/* ── Mobile Slide-Out Navigation Drawer ── */}
      {mobileMenuOpen && (
        <div
          className="mdc-mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <aside className="mdc-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mdc-mobile-drawer-head">
              <div className="mdc-brand-wordmark" style={{ fontSize: '1.4rem' }}>
                MOTO <span>DC</span>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mdc-mobile-group">
              <button
                type="button"
                className="mdc-mobile-nav-btn"
                onClick={() => setMobileExpanded(mobileExpanded === 'bikes' ? '' : 'bikes')}
              >
                <span>Shop By Bike</span>
                <ChevronDown size={16} />
              </button>
              {mobileExpanded === 'bikes' && (
                <div className="mdc-mobile-sublist">
                  {bikeCompanies.slice(0, 8).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="mdc-mobile-sublink"
                      onClick={() => goToRoute(`/bikes/${c.id}`)}
                    >
                      {c.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="mdc-mobile-sublink"
                    style={{ color: '#D62828', fontWeight: 800 }}
                    onClick={() => goToSection('brands')}
                  >
                    View All 19 Brands &rarr;
                  </button>
                </div>
              )}
            </div>

            <div className="mdc-mobile-group">
              <button
                type="button"
                className="mdc-mobile-nav-btn"
                onClick={() => setMobileExpanded(mobileExpanded === 'shop' ? '' : 'shop')}
              >
                <span>Shop</span>
                <ChevronDown size={16} />
              </button>
              {mobileExpanded === 'shop' && (
                <div className="mdc-mobile-sublist">
                  {SHOP_DESTINATIONS.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      className="mdc-mobile-sublink"
                      onClick={() => goToRoute(`/collections/${item.slug}`)}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mdc-mobile-group">
              <button
                type="button"
                className="mdc-mobile-nav-btn"
                onClick={() => setMobileExpanded(mobileExpanded === 'parts' ? '' : 'parts')}
              >
                <span>Shop By Category</span>
                <ChevronDown size={16} />
              </button>
              {mobileExpanded === 'parts' && (
                <div className="mdc-mobile-sublist">
                  {partCategories.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      className="mdc-mobile-sublink"
                      onClick={() => goToRoute(`/collections/${cat.slug}`)}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('find-parts')}>
                <span>Bike Fitment Selector</span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('shop-parts')}>
                <span>Best Sellers</span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('new-arrivals')}>
                <span>New Arrivals</span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('featured-offers')}>
                <span>Featured Offers</span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('trending-accessories')}>
                <span>Trending Accessories</span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mdc-mobile-group">
              <button type="button" className="mdc-mobile-nav-btn" onClick={() => goToSection('store')}>
                <span>Workshop &amp; Contact</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
