import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Truck,
  CreditCard,
  Sparkles,
  Bike,
  Compass
} from 'lucide-react'

const HERO_SLIDES = [
  {
    id: 'slide-1',
    eyebrow: 'MOTO DC • PREMIUM MOTORCYCLE PARTS',
    title: 'BUILT FOR THE',
    titleAccent: 'RIDE.',
    desc: 'Premium motorcycle parts, accessories & riding essentials engineered for extreme highway endurance and track-tested precision.',
    image: '/luxury_touring.jpg',
    primaryCta: 'SHOP PARTS',
    secondaryCta: 'EXPLORE ACCESSORIES',
    badge: 'EXPEDITION & TOURING'
  },
  {
    id: 'slide-2',
    eyebrow: 'RACING TOLERANCE • DYNO PROVEN',
    title: 'UPGRADE YOUR',
    titleAccent: 'MACHINE.',
    desc: 'Direct bolt-on titanium exhausts, 32mm crash protection, sintered braking rotors & high-tensile sprocket kits.',
    image: '/luxury_armor.jpg',
    primaryCta: 'SHOP PARTS',
    secondaryCta: 'EXPLORE ACCESSORIES',
    badge: 'PERFORMANCE SPARES'
  },
  {
    id: 'slide-3',
    eyebrow: 'ALL-INDIA EXPRESS DISPATCH',
    title: 'RIDE WITHOUT',
    titleAccent: 'LIMITS.',
    desc: 'High-intensity auxiliary fog beams, rally-grade aerodynamic visors, and expedition luggage for unrestricted freedom.',
    image: '/luxury_superbike.jpg',
    primaryCta: 'SHOP PARTS',
    secondaryCta: 'EXPLORE ACCESSORIES',
    badge: 'HIGH-VELOCITY GEAR'
  }
]

export default function CinematicHero({ scrollTo, onExploreAccessories }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 })
  const timerRef = useRef(null)

  // Autoplay every 5.5s
  useEffect(() => {
    if (isPaused) return

    timerRef.current = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
    }, 5500)

    return () => clearInterval(timerRef.current)
  }, [isPaused, activeSlide])

  // Mouse Parallax on Desktop
  const handleMouseMove = (e) => {
    if (window.innerWidth < 1024) return
    const { clientX, clientY, currentTarget } = e
    const rect = currentTarget.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width - 0.5) * 20
    const y = ((clientY - rect.top) / rect.height - 0.5) * 20
    setMouseOffset({ x, y })
  }

  const handleMouseLeave = () => {
    setIsPaused(false)
    setMouseOffset({ x: 0, y: 0 })
  }

  const nextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
  }

  const prevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
  }

  const current = HERO_SLIDES[activeSlide]

  return (
    <section
      className="moto-cinematic-hero"
      id="hero"
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={handleMouseLeave}
      aria-label="Hero Showcase"
    >
      {/* ── Background Slides with Parallax & Ken Burns ── */}
      <div className="moto-hero-slides-wrapper">
        {HERO_SLIDES.map((slide, idx) => {
          const isActive = idx === activeSlide
          return (
            <div
              key={slide.id}
              className={`moto-hero-slide ${isActive ? 'is-active' : ''}`}
              aria-hidden={!isActive}
            >
              <img
                src={slide.image}
                alt={slide.title}
                className="moto-hero-bg-img"
                style={{
                  transform: isActive
                    ? `scale(1.08) translate(${mouseOffset.x * 0.3}px, ${mouseOffset.y * 0.3}px)`
                    : 'scale(1)'
                }}
              />
            </div>
          )
        })}
      </div>

      {/* ── Cinematic Dark Gradient Overlays (Vignette & Readability) ── */}
      <div className="moto-hero-vignette-overlay" />

      {/* ── Atmospheric Smoke / Light Particles Layer ── */}
      <div className="moto-hero-fog-layer" />

      {/* ── Hero Foreground Content ── */}
      <div className="moto-hero-container">
        <div
          className="moto-hero-text-block"
          key={current.id}
          style={{
            transform: `translate(${mouseOffset.x * -0.2}px, ${mouseOffset.y * -0.2}px)`
          }}
        >
          {/* Small Eyebrow Label */}
          <div className="moto-hero-eyebrow">
            <span className="moto-eyebrow-pulse" />
            <span>{current.eyebrow}</span>
          </div>

          {/* Large Cinematic Headline */}
          <h1 className="moto-hero-title">
            {current.title} <br />
            <span className="title-accent">{current.titleAccent}</span>
          </h1>

          {/* Supporting Line */}
          <p className="moto-hero-desc">{current.desc}</p>

          {/* Premium CTA Buttons */}
          <div className="moto-hero-cta-group">
            <button
              type="button"
              className="moto-cta-primary"
              onClick={() => scrollTo ? scrollTo('shop-parts') : null}
            >
              <span>{current.primaryCta}</span>
              <ArrowRight size={17} />
            </button>

            <button
              type="button"
              className="moto-cta-secondary"
              onClick={() => {
                if (onExploreAccessories) {
                  onExploreAccessories()
                } else if (scrollTo) {
                  scrollTo('find-parts')
                }
              }}
            >
              <Compass size={17} />
              <span>{current.secondaryCta}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Hero Bottom: 3 Floating Glassmorphism Feature Cards & Slider Controls ── */}
      <div className="moto-hero-bottom-bar">
        <div className="moto-hero-bottom-inner">
          {/* 3 Floating Cards */}
          <div
            className="moto-feature-cards-grid"
            style={{
              transform: `translate(${mouseOffset.x * 0.15}px, ${mouseOffset.y * 0.15}px)`
            }}
          >
            {/* Card 1 */}
            <div
              className="moto-feature-card"
              onClick={() => scrollTo ? scrollTo('services') : null}
            >
              <div className="moto-feature-icon-box">
                <ShieldCheck size={22} strokeWidth={2} />
              </div>
              <div className="moto-feature-card-info">
                <h3>GENUINE PARTS</h3>
                <p>Authentic motorcycle components</p>
              </div>
            </div>

            {/* Card 2 */}
            <div
              className="moto-feature-card"
              onClick={() => scrollTo ? scrollTo('services') : null}
            >
              <div className="moto-feature-icon-box">
                <Truck size={22} strokeWidth={2} />
              </div>
              <div className="moto-feature-card-info">
                <h3>FAST DELIVERY</h3>
                <p>Reliable delivery across India</p>
              </div>
            </div>

            {/* Card 3 */}
            <div
              className="moto-feature-card"
              onClick={() => scrollTo ? scrollTo('services') : null}
            >
              <div className="moto-feature-icon-box">
                <CreditCard size={22} strokeWidth={2} />
              </div>
              <div className="moto-feature-card-info">
                <h3>SECURE SHOPPING</h3>
                <p>Safe payments & easy checkout</p>
              </div>
            </div>
          </div>

          {/* Slider Indicators & Controls (Bottom Right) */}
          <div className="moto-hero-slider-controls">
            <div className="moto-slider-indicator-list">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  className={`moto-slider-indicator-btn ${activeSlide === idx ? 'is-active' : ''}`}
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                >
                  <span>0{idx + 1}</span>
                  <div className="bar" />
                </button>
              ))}
            </div>

            <div className="moto-slider-nav-arrows">
              <button
                type="button"
                className="moto-slider-arrow-btn"
                onClick={prevSlide}
                aria-label="Previous Slide"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="moto-slider-arrow-btn"
                onClick={nextSlide}
                aria-label="Next Slide"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
