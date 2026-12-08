/**
 * Canonical homepage hero carousel slides and cache-busted override helpers.
 * Shared across storefront, admin settings UI, and backend banner persistence.
 */

export const HERO_SLIDES = [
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

export const HERO_SLIDE_IDS = HERO_SLIDES.map((slide) => slide.id)

export function appendImageVersion(url, version) {
  const clean = String(url || '').trim()
  if (!clean) return ''
  if (!version) return clean
  const [base, hash = ''] = clean.split('#')
  const withoutOldV = base.replace(/([?&])v=[^&]*&?/g, '$1').replace(/[?&]$/, '')
  const sep = withoutOldV.includes('?') ? '&' : '?'
  return `${withoutOldV}${sep}v=${encodeURIComponent(String(version))}${hash ? `#${hash}` : ''}`
}

export function mergeHeroSlides(overrideRecord = {}) {
  const slidesMap = overrideRecord?.slides && typeof overrideRecord.slides === 'object' ? overrideRecord.slides : {}
  return HERO_SLIDES.map((slide) => {
    const entry = slidesMap[slide.id]
    const rawOverride = entry && typeof entry.image === 'string' ? entry.image.trim() : ''
    const updatedAt = entry?.updatedAt || null
    const isCustom = Boolean(rawOverride && rawOverride !== slide.image)
    const effectiveImage = isCustom ? appendImageVersion(rawOverride, updatedAt) : slide.image
    return {
      ...slide,
      defaultImage: slide.image,
      image: effectiveImage,
      rawImage: rawOverride || slide.image,
      isCustom,
      updatedAt,
    }
  })
}
