import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronDown,
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  Menu,
  X,
  ShieldCheck,
  Bike,
  Wrench,
  Compass,
  ArrowRight,
  Disc,
  Link2,
  Wind,
  Shield,
  Lightbulb,
  Headphones,
  ExternalLink
} from 'lucide-react'

export default function CinematicHeader({
  navigate,
  scrollTo,
  account,
  openAuth,
  signOut,
  wishlist = [],
  cart = [],
  setCartOpen,
  searchQuery,
  handleSearchChange,
  clearSearch,
  searchInputRef,
  setAdminView,
  updateFinder
}) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState(null)

  // Track scroll position for header glass intensity
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleNavClick = (targetId, categoryKey, companyName) => {
    setActiveDropdown(null)
    setMobileMenuOpen(false)
    if (companyName && updateFinder) {
      updateFinder('company', companyName)
      if (scrollTo) scrollTo('find-parts')
      return
    }
    if (categoryKey) {
      navigate(`/collections/${categoryKey}`)
      return
    }
    if (targetId && scrollTo) {
      scrollTo(targetId)
    } else {
      navigate('/')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <>
      <header className={`moto-header-wrapper ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="moto-header-inner">
          {/* ── Left: MOTO DC Brand Logo ── */}
          <button
            type="button"
            className="moto-brand-logo"
            onClick={() => handleNavClick()}
            aria-label="MOTO DC Pitshop Home"
          >
            <div className="moto-brand-badge">PITSHOP</div>
            <div className="moto-brand-text">
              MOTO <span>DC</span>
            </div>
          </button>

          {/* ── Center: Desktop Navigation Links with Dropdown Arrows ── */}
          <nav className="moto-nav-desktop" aria-label="Main Navigation">
            {/* HOME */}
            <div className="moto-nav-item">
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick()}
              >
                HOME
              </button>
            </div>

            {/* SHOP BY BIKE (Dropdown) */}
            <div
              className="moto-nav-item"
              onMouseEnter={() => setActiveDropdown('bikes')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('find-parts')}
              >
                SHOP BY BIKE
                <ChevronDown size={13} className="moto-nav-arrow" />
              </button>
              <div className="moto-dropdown-menu">
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'Royal Enfield')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>Royal Enfield (Himalayan / Hunter / GT)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'KTM')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>KTM (Duke 250 / 390 / RC / ADV)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'Yamaha')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>Yamaha (R15 V4 / MT-15 / Aerox)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'Kawasaki')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>Kawasaki (Ninja 300 / 400 / Z900)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'BMW Motorrad')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>BMW Motorrad (G310R / G310GS)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'Triumph')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>Triumph (Speed 400 / Scrambler 400X)</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, null, 'Ducati')}
                >
                  <Bike size={16} className="item-icon" />
                  <span>Ducati (Monster / Panigale / Scrambler)</span>
                </button>
              </div>
            </div>

            {/* MOTORCYCLE PARTS (Dropdown) */}
            <div
              className="moto-nav-item"
              onMouseEnter={() => setActiveDropdown('parts')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('shop-parts')}
              >
                MOTORCYCLE PARTS
                <ChevronDown size={13} className="moto-nav-arrow" />
              </button>
              <div className="moto-dropdown-menu">
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, 'brake-pads')}
                >
                  <Disc size={16} className="item-icon" />
                  <span>Braking & Sintered Rotors</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, 'chain-sprocket')}
                >
                  <Link2 size={16} className="item-icon" />
                  <span>Chain & Sprocket Drive Kits</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick(null, 'air-filters')}
                >
                  <Wind size={16} className="item-icon" />
                  <span>High-Flow Air & Oil Filters</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('shop-parts')}
                >
                  <Wrench size={16} className="item-icon" />
                  <span>Performance Exhausts & Sliders</span>
                </button>
              </div>
            </div>

            {/* ACCESSORIES (Dropdown) */}
            <div
              className="moto-nav-item"
              onMouseEnter={() => setActiveDropdown('acc')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('shop-parts')}
              >
                ACCESSORIES
                <ChevronDown size={13} className="moto-nav-arrow" />
              </button>
              <div className="moto-dropdown-menu">
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('shop-parts')}
                >
                  <Shield size={16} className="item-icon" />
                  <span>Heavy-Duty Crash Guards & Armor</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('shop-parts')}
                >
                  <Lightbulb size={16} className="item-icon" />
                  <span>Auxiliary LED Fog Beams</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('shop-parts')}
                >
                  <Compass size={16} className="item-icon" />
                  <span>Rally Visors & Touring Windshields</span>
                </button>
              </div>
            </div>

            {/* RIDING GEAR (Dropdown) */}
            <div
              className="moto-nav-item"
              onMouseEnter={() => setActiveDropdown('gear')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('collections')}
              >
                RIDING GEAR
                <ChevronDown size={13} className="moto-nav-arrow" />
              </button>
              <div className="moto-dropdown-menu">
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('collections')}
                >
                  <span>All-Weather Touring Jackets</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('collections')}
                >
                  <span>Reinforced Carbon Riding Gloves</span>
                </button>
                <button
                  type="button"
                  className="moto-dropdown-item"
                  onClick={() => handleNavClick('collections')}
                >
                  <span>Waterproof Adventure Boots</span>
                </button>
              </div>
            </div>

            {/* HELMETS */}
            <div className="moto-nav-item">
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('collections')}
              >
                HELMETS
              </button>
            </div>

            {/* LUGGAGE */}
            <div className="moto-nav-item">
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('collections')}
              >
                LUGGAGE
              </button>
            </div>

            {/* CONTACT */}
            <div className="moto-nav-item">
              <button
                type="button"
                className="moto-nav-link"
                onClick={() => handleNavClick('store')}
              >
                CONTACT
              </button>
            </div>

            {/* ADMIN ACCESS */}
            <div className="moto-nav-item">
              <button
                type="button"
                className="moto-nav-link"
                style={{ color: 'var(--moto-gold)', fontWeight: 800 }}
                onClick={() => {
                  if (setAdminView) {
                    setAdminView(true)
                    window.history.pushState({}, '', '/admin')
                  }
                }}
              >
                ⚡ ADMIN
              </button>
            </div>
          </nav>

          {/* ── Right Actions: Search, Account, Wishlist, Cart, SHOP NOW CTA ── */}
          <div className="moto-header-actions">
            {/* Search Toggle / Input */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              {searchOpen ? (
                <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '8px', padding: '0.35rem 0.75rem', border: '1px solid var(--moto-border-gold)' }}>
                  <input
                    ref={searchInputRef}
                    type="search"
                    placeholder="Search motorcycle parts..."
                    value={searchQuery}
                    onChange={(e) => handleSearchChange && handleSearchChange(e.target.value)}
                    style={{ background: 'none', border: 'none', outline: 'none', color: '#ffffff', fontSize: '0.82rem', width: '180px' }}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => { clearSearch && clearSearch(); setSearchOpen(false) }}
                    style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="moto-action-icon-btn"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search Catalog"
                  title="Search Parts"
                >
                  <Search size={18} />
                </button>
              )}
            </div>

            {/* Account / Login */}
            {account ? (
              <button
                type="button"
                className="moto-action-icon-btn"
                onClick={signOut}
                title={`Signed in as ${account.name || account.email}`}
                aria-label="Sign Out"
              >
                <UserRound size={18} />
              </button>
            ) : (
              <button
                type="button"
                className="moto-action-icon-btn"
                onClick={() => openAuth && openAuth()}
                title="Account / Login"
                aria-label="Account Login"
              >
                <UserRound size={18} />
              </button>
            )}

            {/* Wishlist */}
            <button
              type="button"
              className="moto-action-icon-btn"
              onClick={() => handleNavClick('shop-parts')}
              aria-label={`Wishlist, ${wishlist.length} saved`}
              title="Saved Spares"
            >
              <Heart
                size={18}
                fill={wishlist.length > 0 ? 'var(--moto-gold)' : 'none'}
                color={wishlist.length > 0 ? 'var(--moto-gold)' : 'currentColor'}
              />
              {wishlist.length > 0 && (
                <span className="moto-badge-count">{wishlist.length}</span>
              )}
            </button>

            {/* Cart Button */}
            <button
              type="button"
              className="moto-cart-btn"
              onClick={() => setCartOpen && setCartOpen(true)}
              aria-label="Open Shopping Cart"
            >
              <ShoppingBag size={17} />
              <span className="desktop-only">Cart</span>
              <b>{cart.length}</b>
            </button>

            {/* Premium "SHOP NOW" Button */}
            <button
              type="button"
              className="moto-nav-shop-cta desktop-only"
              onClick={() => handleNavClick('shop-parts')}
            >
              <span>SHOP NOW</span>
              <ArrowRight size={15} />
            </button>

            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              className="moto-mobile-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Mobile Menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Continuous Horizontal Marquee Announcement Bar ── */}
      <div className="moto-promo-marquee-bar" aria-label="Store Announcements">
        <div className="moto-marquee-track">
          {/* Group 1 */}
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>FREE SHIPPING ABOVE <strong className="highlight-gold">₹3000</strong></span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>100% <strong className="highlight-gold">GENUINE</strong> MOTORCYCLE PARTS</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>EASY <strong className="highlight-gold">7-DAY</strong> RETURNS</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>ALL-INDIA <strong className="highlight-gold">EXPRESS DISPATCH</strong></span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>OFFICIAL <strong className="highlight-gold">MOTO DC</strong> WARRANTY</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>CASH ON DELIVERY & <strong className="highlight-gold">UPI ACCEPTED</strong></span>
          </div>

          {/* Group 2 (Repeated for seamless infinite continuous scroll) */}
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>FREE SHIPPING ABOVE <strong className="highlight-gold">₹3000</strong></span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>100% <strong className="highlight-gold">GENUINE</strong> MOTORCYCLE PARTS</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>EASY <strong className="highlight-gold">7-DAY</strong> RETURNS</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>ALL-INDIA <strong className="highlight-gold">EXPRESS DISPATCH</strong></span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>OFFICIAL <strong className="highlight-gold">MOTO DC</strong> WARRANTY</span>
          </div>
          <div className="moto-marquee-item">
            <span className="moto-marquee-dot" />
            <span>CASH ON DELIVERY & <strong className="highlight-gold">UPI ACCEPTED</strong></span>
          </div>
        </div>
      </div>

      {/* ── Mobile Slide-Out Drawer Navigation ── */}
      {mobileMenuOpen && (
        <div className="moto-mobile-drawer">
          <div className="moto-mobile-drawer-header">
            <div className="moto-brand-text" style={{ fontSize: '1.5rem' }}>
              MOTO <span>DC</span>
            </div>
            <button
              type="button"
              className="moto-action-icon-btn"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X size={20} />
            </button>
          </div>

          <div className="moto-mobile-nav-list">
            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick()}
            >
              <span>HOME</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('find-parts')}
            >
              <span>SHOP BY BIKE</span>
              <Bike size={16} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('shop-parts')}
            >
              <span>MOTORCYCLE PARTS</span>
              <Wrench size={16} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('shop-parts')}
            >
              <span>ACCESSORIES</span>
              <Shield size={16} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('collections')}
            >
              <span>RIDING GEAR</span>
              <Compass size={16} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('collections')}
            >
              <span>HELMETS</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('collections')}
            >
              <span>LUGGAGE</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="moto-mobile-nav-item"
              onClick={() => handleNavClick('store')}
            >
              <span>CONTACT</span>
              <Headphones size={16} />
            </button>

            <button
              type="button"
              className="moto-nav-shop-cta"
              style={{ width: '100%', marginTop: '1rem', justifyContent: 'center' }}
              onClick={() => handleNavClick('shop-parts')}
            >
              <span>SHOP ALL PARTS NOW</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
