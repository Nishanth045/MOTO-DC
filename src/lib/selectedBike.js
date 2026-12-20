const STORAGE_KEY = 'moto_dc_selected_bike'
const CHANGE_EVENT = 'motodc:selected-bike-changed'

// Helmet & Tyre shopping works independently by size / tyre size without requiring a bike
export const BIKE_EXEMPT_CATEGORIES = new Set(['helmets', 'tyres'])

export function isBikeExemptCategory(slug) {
  return BIKE_EXEMPT_CATEGORIES.has(String(slug || '').trim().toLowerCase())
}

export function isTyreSizeQuery(query) {
  return /\b\d{2,3}\s*\/\s*\d{2,3}(?:\s*[-rR/]\s*\d{2})?\b/.test(String(query || ''))
}

export function isStandAloneGearSearch(query) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return false
  if (isTyreSizeQuery(q)) return true
  return /\b(helmet|helmets|tyre|tyres|tire|tires|visor)\b/i.test(q)
}

export function getSelectedBike() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    if (!parsed.companyId && !parsed.company && !parsed.modelId && !parsed.model) return null
    return {
      companyId: parsed.companyId || '',
      company: parsed.company || '',
      modelId: parsed.modelId || '',
      model: parsed.model || '',
      year: parsed.year ? String(parsed.year).trim() : '',
    }
  } catch {
    return null
  }
}

export function setSelectedBike(bike) {
  if (typeof window === 'undefined') return null
  if (!bike || (!bike.companyId && !bike.company && !bike.modelId && !bike.model)) {
    clearSelectedBike()
    return null
  }
  const normalized = {
    companyId: bike.companyId || '',
    company: bike.company || '',
    modelId: bike.modelId || '',
    model: bike.model || '',
    year: bike.year ? String(bike.year).trim() : '',
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: normalized }))
  } catch {
    // ignore storage quota errors
  }
  return normalized
}

export function clearSelectedBike() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: null }))
  } catch {
    // ignore
  }
}

export function subscribeSelectedBike(listener) {
  if (typeof window === 'undefined') return () => {}
  const handler = (event) => listener(event.detail !== undefined ? event.detail : getSelectedBike())
  const storageHandler = (event) => {
    if (event.key === STORAGE_KEY) listener(getSelectedBike())
  }
  window.addEventListener(CHANGE_EVENT, handler)
  window.addEventListener('storage', storageHandler)
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler)
    window.removeEventListener('storage', storageHandler)
  }
}
