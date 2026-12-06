import React, { useState, useEffect } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Truck,
  CreditCard,
  Bike,
} from 'lucide-react'

const HERO_SLIDES = [
  {
    id: 'slide-touring',
    badge: 'MOTO DC PITSHOP • TOURING & EXPEDITION',
    title: 'BUILT FOR THE',
    titleAccent: 'OPEN HIGHWAY.',
    desc: 'High-output LED headlamps, touring accessories, and road-ready spares engineered for long-distance reliability across every terrain.',
    image: '/luxury_touring.jpg',
    primaryCta: 'Shop Best Sellers',
    primaryTarget: 'shop-parts',
    secondaryCta: 'Select Your Bike',
    secondaryTarget: 'find-parts',
  },
  {
    id: 'slide-performance',
    badge: 'PERFORMANCE & BRAKING HARDWARE',
    title: 'PRECISION',
    titleAccent: 'UPGRADES.',
    desc: 'Direct bolt-on sintered brake pads, X-ring chain kits, high-flow air filters, and titanium slip-on exhausts built for responsive control.',
    image: '/luxury_armor.jpg',
    primaryCta: 'Explore Categories',
    primaryTarget: 'categories',
    secondaryCta: 'Shop By Bike',
    secondaryTarget: 'find-parts',
  },
  {
    id: 'slide-superbike',
    badge: 'TRACK & STREET ESSENTIALS',
    title: 'RIDE WITH',
    titleAccent: 'CONFIDENCE.',
    desc: 'Quality motorcycle spares and accessories for daily commuters, street nakeds, and flagship superbikes with pan-India dispatch.',
    image: '/luxury_superbike.jpg',
    primaryCta: 'View New Arrivals',
    primaryTarget: 'new-arrivals',
    secondaryCta: 'Browse Brands',
    secondaryTarget: 'brands',
  },
]

export default function CinematicHero({ scrollTo, onExploreAccessories }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (isPaused) return
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [isPaused])

  const nextSlide = () => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
  const prevSlide = () => setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)

  const current = HERO_SLIDES[activeSlide]

  return (
    <section className="mdc-hero-section" id="hero" aria-label="Featured Motorcycle Banner Carousel">
      <div className="mdc-hero-container">
        <div
          className="mdc-hero-carousel"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.id}
              className={`mdc-hero-slide ${idx === activeSlide ? 'is-active' : ''}`}
              aria-hidden={idx !== activeSlide}
            >
              <img
                src={slide.image}
                alt={`${slide.title} ${slide.titleAccent}`}
                className="mdc-hero-img"
              />
            </div>
          ))}

          <div className="mdc-hero-scrim" />

          <div className="mdc-hero-content" key={current.id}>
            <span className="mdc-hero-badge">{current.badge}</span>
            <h1 className="mdc-hero-title">
              {current.title} <br />
              <span>{current.titleAccent}</span>
            </h1>
            <p className="mdc-hero-desc">{current.desc}</p>
            <div className="mdc-hero-ctas">
              <button
                type="button"
                className="button button-primary"
                onClick={() => scrollTo?.(current.primaryTarget)}
              >
                <span>{current.primaryCta}</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="mdc-hero-btn-secondary"
                onClick={() => {
                  if (current.secondaryTarget === 'categories' && onExploreAccessories) {
                    onExploreAccessories()
                  } else {
                    scrollTo?.(current.secondaryTarget)
                  }
                }}
              >
                <Bike size={16} />
                <span>{current.secondaryCta}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            className="mdc-hero-arrow prev"
            onClick={prevSlide}
            aria-label="Previous banner slide"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="mdc-hero-arrow next"
            onClick={nextSlide}
            aria-label="Next banner slide"
          >
            <ChevronRight size={20} />
          </button>

          <div className="mdc-hero-dots" role="tablist" aria-label="Banner slide selector">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={activeSlide === idx}
                aria-label={`Slide ${idx + 1}`}
                className={`mdc-hero-dot ${activeSlide === idx ? 'is-active' : ''}`}
                onClick={() => setActiveSlide(idx)}
              />
            ))}
          </div>
        </div>

        {/* Bright Quick-Trust Bar Under Carousel */}
        <div className="mdc-hero-trust-strip">
          <div className="mdc-trust-pill">
            <div className="mdc-trust-icon">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3>Genuine Components</h3>
              <p>Direct bolt-on motorcycle parts &amp; accessories</p>
            </div>
          </div>

          <div className="mdc-trust-pill">
            <div className="mdc-trust-icon">
              <Truck size={20} />
            </div>
            <div>
              <h3>All-India Dispatch</h3>
              <p>Free shipping on eligible orders above ₹3,000</p>
            </div>
          </div>

          <div className="mdc-trust-pill">
            <div className="mdc-trust-icon">
              <CreditCard size={20} />
            </div>
            <div>
              <h3>Secure Checkout</h3>
              <p>UPI, Cards, Net Banking &amp; Cash on Delivery</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
