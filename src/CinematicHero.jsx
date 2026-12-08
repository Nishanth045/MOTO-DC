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
import { HERO_SLIDES, mergeHeroSlides } from './data/heroSlides'
import { heroBannersApi, unwrapApiData } from './services/api'

export default function CinematicHero({ scrollTo, onExploreAccessories }) {
  const [slides, setSlides] = useState(() => mergeHeroSlides())
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    let cancelled = false
    heroBannersApi
      .getPublic()
      .then((res) => {
        if (cancelled) return
        const payload = unwrapApiData(res)
        const remoteSlides = Array.isArray(payload?.slides) ? payload.slides : []
        if (remoteSlides.length === 0) return
        const byId = new Map(remoteSlides.map((s) => [s.id, s]))
        setSlides(
          HERO_SLIDES.map((base) => {
            const remote = byId.get(base.id)
            if (!remote || typeof remote.image !== 'string' || !remote.image.trim()) {
              return { ...base, defaultImage: base.image }
            }
            return {
              ...base,
              defaultImage: base.image,
              image: remote.image,
              isCustom: Boolean(remote.isCustom),
              updatedAt: remote.updatedAt || null,
            }
          })
        )
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (isPaused) return
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [isPaused, slides.length])

  const nextSlide = () => setActiveSlide((prev) => (prev + 1) % slides.length)
  const prevSlide = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)

  const current = slides[activeSlide] || slides[0]

  return (
    <section className="mdc-hero-section" id="hero" aria-label="Featured Motorcycle Banner Carousel">
      <div className="mdc-hero-container">
        <div
          className="mdc-hero-carousel"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              data-hero-slide-id={slide.id}
              className={`mdc-hero-slide ${idx === activeSlide ? 'is-active' : ''}`}
              aria-hidden={idx !== activeSlide}
            >
              <img
                src={slide.image}
                alt={`${slide.title} ${slide.titleAccent}`}
                className="mdc-hero-img"
                onError={(e) => {
                  const fallback = slide.defaultImage || '/luxury_touring.jpg'
                  if (fallback && !e.currentTarget.src.endsWith(fallback)) {
                    e.currentTarget.src = fallback
                  }
                }}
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
            {slides.map((slide, idx) => (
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
