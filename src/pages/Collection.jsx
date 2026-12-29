/**
 * Collection.jsx — Dynamic category & attribute product listing page
 * Route: /collections/:category?search=...&brand=...&model=...
 */
import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom'
import { Search, SlidersHorizontal, ChevronRight, X, ShoppingBag, Heart, RotateCcw, AlertCircle, Bike } from 'lucide-react'
import { partCategories, bikeCompanies, findCategory } from '../data/bikeData.js'
import { getBikeBrands, getCategories, getProducts } from '../lib/api.js'
import { formatProductRecord, getSingleVariant, hasMultipleVariants } from '../lib/productFormat.js'
import {
  clearSelectedBike,
  getSelectedBike,
  isBikeExemptCategory,
  setSelectedBike,
  subscribeSelectedBike,
} from '../lib/selectedBike.js'

const PAGE_SIZE = 24

const HELMET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const HELMET_TYPES = ['Full Face', 'Modular', 'Open Face', 'Off-Road / ADV', 'Half Face']
const TYRE_SIZES = ['80/100-18', '90/90-17', '90/90-19', '100/80-17', '100/90-18', '110/70-17', '120/80-17', '130/70-17', '140/70-17', '150/60-17']
const TYRE_POSITIONS = ['Front', 'Rear', 'Front & Rear Set']
const TUBE_TYPES = ['Tubeless', 'Tube Type']
const LIGHT_TYPES = ['Headlamp / LED Bulb', 'Fog Light / Aux', 'Turn Indicator', 'Tail Lamp', 'DRL / Accent']
const ENGINE_PART_TYPES = ['Piston & Rings', 'Gasket Set', 'Spark Plug', 'Timing Chain', 'Valve & Cam', 'Oil Seal']
const YEAR_OPTIONS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Best Match' },
  { value: 'newest', label: 'Newest First' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A to Z' },
]

const AUTO_BIKE_CATEGORIES = new Set(['engine-parts', 'lighting'])

function renderFitmentBadgeStyle(status) {
  if (status === 'compatible') {
    return { background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0' }
  }
  if (status === 'universal') {
    return { background: '#EFF6FF', color: '#1E40AF', border: '1px solid #BFDBFE' }
  }
  return { background: '#F8FAFC', color: '#475569', border: '1px solid #CBD5E1' }
}

export default function Collection({ onAddToCart, onBuyNow, onAddToWishlist, onSelectProduct, wishlist = [] }) {
  const { category } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(() => Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1))
  const [brandsList, setBrandsList] = useState(bikeCompanies)
  const [categoriesList, setCategoriesList] = useState(partCategories)
  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '')
  const [sortBy, setSortBy] = useState(() => searchParams.get('sort') || 'newest')
  const [filterBrand, setFilterBrand] = useState(() => searchParams.get('brand') || '')
  const [filterModel, setFilterModel] = useState(() => searchParams.get('model') || '')
  const [filterYear, setFilterYear] = useState(() => searchParams.get('year') || '')
  const [filterProductBrand, setFilterProductBrand] = useState(() => searchParams.get('productBrand') || '')
  const [filterAvailability, setFilterAvailability] = useState(() => searchParams.get('availability') || 'all')
  const [filterPrice, setFilterPrice] = useState(() => ({
    min: searchParams.get('minPrice') || '',
    max: searchParams.get('maxPrice') || '',
  }))

  // Category-specific attributes
  const [helmetSize, setHelmetSize] = useState(() => searchParams.get('helmetSize') || '')
  const [helmetType, setHelmetType] = useState(() => searchParams.get('helmetType') || '')
  const [tyreSize, setTyreSize] = useState(() => searchParams.get('tyreSize') || '')
  const [tyrePosition, setTyrePosition] = useState(() => searchParams.get('tyrePosition') || '')
  const [tubeType, setTubeType] = useState(() => searchParams.get('tubeType') || '')
  const [lightType, setLightType] = useState(() => searchParams.get('lightType') || '')
  const [partType, setPartType] = useState(() => searchParams.get('partType') || '')
  const [fitmentMode, setFitmentMode] = useState(() => searchParams.get('fitment') || 'all')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const [savedBike, setSavedBike] = useState(() => getSelectedBike())
  const [bypassSavedBike, setBypassSavedBike] = useState(false)

  useEffect(() => {
    return subscribeSelectedBike((next) => setSavedBike(next))
  }, [])

  const requestSeq = useRef(0)

  // Keep state synced when external navigation changes URL query params or category route
  useEffect(() => {
    const spSearch = searchParams.get('search') || ''
    const spBrand = searchParams.get('brand') || ''
    const spModel = searchParams.get('model') || ''
    const spYear = searchParams.get('year') || ''
    const spProductBrand = searchParams.get('productBrand') || ''
    const spHelmetSize = searchParams.get('helmetSize') || ''
    const spHelmetType = searchParams.get('helmetType') || ''
    const spTyreSize = searchParams.get('tyreSize') || ''
    const spTyrePos = searchParams.get('tyrePosition') || ''
    const spTubeType = searchParams.get('tubeType') || ''
    const spLightType = searchParams.get('lightType') || ''
    const spPartType = searchParams.get('partType') || ''
    const spFitment = searchParams.get('fitment') || 'all'
    const spAvail = searchParams.get('availability') || 'all'
    const spSort = searchParams.get('sort') || (spSearch ? 'relevance' : 'newest')
    const spMin = searchParams.get('minPrice') || ''
    const spMax = searchParams.get('maxPrice') || ''
    const spPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)

    setSearchQuery(spSearch)
    setFilterBrand(spBrand)
    setFilterModel(spModel)
    setFilterYear(spYear)
    setFilterProductBrand(spProductBrand)
    setHelmetSize(spHelmetSize)
    setHelmetType(spHelmetType)
    setTyreSize(spTyreSize)
    setTyrePosition(spTyrePos)
    setTubeType(spTubeType)
    setLightType(spLightType)
    setPartType(spPartType)
    setFitmentMode(spFitment)
    setFilterAvailability(spAvail)
    setSortBy(spSort)
    setFilterPrice({ min: spMin, max: spMax })
    setPage(spPage)
    setBypassSavedBike(false)
  }, [category, searchParams])

  useEffect(() => {
    getBikeBrands(true)
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) setBrandsList(rows)
      })
      .catch(() => {})
    getCategories()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) setCategoriesList(rows)
      })
      .catch(() => {})
  }, [])

  const syncUrlParams = useCallback(
    (overrides = {}) => {
      const nextState = {
        search: searchQuery,
        brand: filterBrand,
        model: filterModel,
        year: filterYear,
        productBrand: filterProductBrand,
        helmetSize,
        helmetType,
        tyreSize,
        tyrePosition,
        tubeType,
        lightType,
        partType,
        fitment: fitmentMode,
        availability: filterAvailability,
        sort: sortBy,
        minPrice: filterPrice.min,
        maxPrice: filterPrice.max,
        page,
        ...overrides,
      }
      const next = new URLSearchParams()
      if (nextState.search.trim()) next.set('search', nextState.search.trim())
      if (nextState.brand) next.set('brand', nextState.brand)
      if (nextState.model) next.set('model', nextState.model)
      if (nextState.year) next.set('year', nextState.year)
      if (nextState.productBrand.trim()) next.set('productBrand', nextState.productBrand.trim())
      if (nextState.helmetSize) next.set('helmetSize', nextState.helmetSize)
      if (nextState.helmetType) next.set('helmetType', nextState.helmetType)
      if (nextState.tyreSize.trim()) next.set('tyreSize', nextState.tyreSize.trim())
      if (nextState.tyrePosition) next.set('tyrePosition', nextState.tyrePosition)
      if (nextState.tubeType) next.set('tubeType', nextState.tubeType)
      if (nextState.lightType) next.set('lightType', nextState.lightType)
      if (nextState.partType) next.set('partType', nextState.partType)
      if (nextState.fitment && nextState.fitment !== 'all') next.set('fitment', nextState.fitment)
      if (nextState.availability && nextState.availability !== 'all') next.set('availability', nextState.availability)
      if (nextState.sort && nextState.sort !== 'newest') next.set('sort', nextState.sort)
      if (nextState.minPrice !== '') next.set('minPrice', nextState.minPrice)
      if (nextState.maxPrice !== '') next.set('maxPrice', nextState.maxPrice)
      if (Number(nextState.page) > 1) next.set('page', String(nextState.page))
      setSearchParams(next, { replace: true })
    },
    [
      searchQuery,
      filterBrand,
      filterModel,
      filterYear,
      filterProductBrand,
      helmetSize,
      helmetType,
      tyreSize,
      tyrePosition,
      tubeType,
      lightType,
      partType,
      fitmentMode,
      filterAvailability,
      sortBy,
      filterPrice.min,
      filterPrice.max,
      page,
      setSearchParams,
    ]
  )

  const catInfo =
    category === 'all' || !category
      ? {
          slug: 'all',
          name: 'All Parts & Riding Gear',
          desc: 'Browse the complete Moto DC catalog of motorcycle spares, helmets, tyres, lighting, and upgrades.',
          image: '/images/categories/accessories.webp',
        }
      : categoriesList.find((c) => c.slug === category) ||
        findCategory(category) || {
          slug: category,
          name: category?.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          desc: 'Motorcycle parts and accessories',
        }

  const activeCategorySlug = catInfo.slug
  const isGearWithoutBike = isBikeExemptCategory(activeCategorySlug)
  const shouldAutoApplySavedBike =
    !isGearWithoutBike &&
    !bypassSavedBike &&
    !filterBrand &&
    !filterModel &&
    fitmentMode !== 'universal' &&
    AUTO_BIKE_CATEGORIES.has(activeCategorySlug) &&
    Boolean(savedBike && (savedBike.companyId || savedBike.company || savedBike.model))

  const effectiveBrand = isGearWithoutBike
    ? ''
    : filterBrand || (shouldAutoApplySavedBike ? savedBike?.companyId || savedBike?.company || '' : '')
  const effectiveModel = isGearWithoutBike
    ? ''
    : filterModel || (shouldAutoApplySavedBike ? savedBike?.model || '' : '')
  const effectiveYear = isGearWithoutBike
    ? ''
    : filterYear || (shouldAutoApplySavedBike ? savedBike?.year || '' : '')

  const activeBikeContext = !isGearWithoutBike && (effectiveBrand || effectiveModel)
    ? { company: effectiveBrand, model: effectiveModel, year: effectiveYear }
    : savedBike

  const selectedCompany = brandsList.find(
    (c) =>
      c.id === effectiveBrand ||
      c.slug === effectiveBrand ||
      c.name.toLowerCase() === String(effectiveBrand || '').toLowerCase()
  )

  const loadProducts = useCallback(async () => {
    const seq = ++requestSeq.current
    setLoading(true)
    setError('')
    try {
      const effectiveSort = searchQuery.trim() && sortBy === 'newest' && !searchParams.get('sort')
        ? 'relevance'
        : sortBy
      const params = {
        sort: effectiveSort,
        page,
        limit: PAGE_SIZE,
      }
      if (activeCategorySlug && activeCategorySlug !== 'all') params.category = activeCategorySlug
      if (!isGearWithoutBike && effectiveBrand) params.company = effectiveBrand
      if (!isGearWithoutBike && effectiveModel) params.model = effectiveModel
      if (!isGearWithoutBike && effectiveYear) params.year = effectiveYear
      if (filterProductBrand.trim()) params.productBrand = filterProductBrand.trim()
      if (helmetSize) params.helmetSize = helmetSize
      if (helmetType) params.helmetType = helmetType
      if (tyreSize.trim()) params.tyreSize = tyreSize.trim()
      if (tyrePosition) params.tyrePosition = tyrePosition
      if (tubeType) params.tubeType = tubeType
      if (lightType) params.lightType = lightType
      if (partType) params.partType = partType
      if (fitmentMode && fitmentMode !== 'all') params.fitmentMode = fitmentMode
      if (searchQuery.trim()) params.search = searchQuery.trim()
      if (filterAvailability === 'in-stock') params.inStock = 'true'
      else if (filterAvailability === 'out-of-stock') params.inStock = 'false'

      if (filterPrice.min !== '') {
        const minNum = Number(filterPrice.min)
        if (Number.isFinite(minNum) && minNum >= 0) params.minPrice = minNum
      }
      if (filterPrice.max !== '') {
        const maxNum = Number(filterPrice.max)
        if (Number.isFinite(maxNum) && maxNum >= 0) params.maxPrice = maxNum
      }

      const result = await getProducts(params)
      if (seq !== requestSeq.current) return

      const rawItems = Array.isArray(result?.items) ? result.items : []
      const formatted = rawItems.map((item) => formatProductRecord(item, activeBikeContext))

      setProducts(formatted)
      setTotal(Number(result?.total ?? formatted.length))
      setTotalPages(Math.max(1, Number(result?.totalPages ?? 1)))
      setHasLoaded(true)
    } catch (err) {
      if (seq !== requestSeq.current) return
      setError(err?.message || 'Unable to load products right now.')
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false)
      }
    }
  }, [
    activeCategorySlug,
    isGearWithoutBike,
    effectiveBrand,
    effectiveModel,
    effectiveYear,
    filterProductBrand,
    helmetSize,
    helmetType,
    tyreSize,
    tyrePosition,
    tubeType,
    lightType,
    partType,
    fitmentMode,
    searchQuery,
    sortBy,
    searchParams,
    filterAvailability,
    filterPrice.min,
    filterPrice.max,
    page,
  ])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const clearAllFilters = () => {
    setFilterBrand('')
    setFilterModel('')
    setFilterYear('')
    setFilterProductBrand('')
    setHelmetSize('')
    setHelmetType('')
    setTyreSize('')
    setTyrePosition('')
    setTubeType('')
    setLightType('')
    setPartType('')
    setFitmentMode('all')
    setSearchQuery('')
    setFilterPrice({ min: '', max: '' })
    setFilterAvailability('all')
    setSortBy('newest')
    setPage(1)
    setSearchParams({}, { replace: true })
  }

  const clearFilter = (type) => {
    const patch = { page: 1 }
    if (type === 'brand') {
      setFilterBrand(''); setFilterModel(''); setBypassSavedBike(true); patch.brand = ''; patch.model = ''
    }
    if (type === 'model') { setFilterModel(''); setBypassSavedBike(true); patch.model = '' }
    if (type === 'year') { setFilterYear(''); patch.year = '' }
    if (type === 'productBrand') { setFilterProductBrand(''); patch.productBrand = '' }
    if (type === 'helmetSize') { setHelmetSize(''); patch.helmetSize = '' }
    if (type === 'helmetType') { setHelmetType(''); patch.helmetType = '' }
    if (type === 'tyreSize') { setTyreSize(''); patch.tyreSize = '' }
    if (type === 'tyrePosition') { setTyrePosition(''); patch.tyrePosition = '' }
    if (type === 'tubeType') { setTubeType(''); patch.tubeType = '' }
    if (type === 'lightType') { setLightType(''); patch.lightType = '' }
    if (type === 'partType') { setPartType(''); patch.partType = '' }
    if (type === 'fitment') { setFitmentMode('all'); patch.fitment = 'all' }
    if (type === 'search') { setSearchQuery(''); patch.search = '' }
    if (type === 'price') { setFilterPrice({ min: '', max: '' }); patch.minPrice = ''; patch.maxPrice = '' }
    if (type === 'availability') { setFilterAvailability('all'); patch.availability = 'all' }
    setPage(1)
    syncUrlParams(patch)
  }

  const activeFilters = [
    !isGearWithoutBike && effectiveBrand && { type: 'brand', label: `Bike Make: ${selectedCompany?.name || effectiveBrand}` },
    !isGearWithoutBike && effectiveModel && { type: 'model', label: `Model: ${effectiveModel}` },
    !isGearWithoutBike && effectiveYear && { type: 'year', label: `Year: ${effectiveYear}` },
    filterProductBrand && { type: 'productBrand', label: `Brand: ${filterProductBrand}` },
    helmetSize && { type: 'helmetSize', label: `Size: ${helmetSize}` },
    helmetType && { type: 'helmetType', label: `Type: ${helmetType}` },
    tyreSize && { type: 'tyreSize', label: `Tyre Size: ${tyreSize}` },
    tyrePosition && { type: 'tyrePosition', label: `Position: ${tyrePosition}` },
    tubeType && { type: 'tubeType', label: `Tube: ${tubeType}` },
    lightType && { type: 'lightType', label: `Light: ${lightType}` },
    partType && { type: 'partType', label: `Part Type: ${partType}` },
    fitmentMode !== 'all' && { type: 'fitment', label: fitmentMode === 'universal' ? 'Universal Fit Only' : 'Compatible Fitments' },
    searchQuery && { type: 'search', label: `Search: "${searchQuery}"` },
    (filterPrice.min !== '' || filterPrice.max !== '') && {
      type: 'price',
      label: `Price: ₹${filterPrice.min || 0} – ${filterPrice.max ? `₹${filterPrice.max}` : 'Any'}`,
    },
    filterAvailability !== 'all' && {
      type: 'availability',
      label: filterAvailability === 'in-stock' ? 'In Stock Only' : 'Out of Stock Only',
    },
  ].filter(Boolean)

  return (
    <div className="collection-page">
      <div className="breadcrumb-bar">
        <div className="breadcrumb-inner">
          <Link to="/" className="breadcrumb-link">Home</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          <Link to="/collections/all" className="breadcrumb-link">Shop</Link>
          <ChevronRight size={14} className="breadcrumb-sep" />
          {!isGearWithoutBike && filterBrand && (
            <>
              <Link to={`/bikes/${filterBrand}`} className="breadcrumb-link">
                {selectedCompany?.name || filterBrand}
              </Link>
              <ChevronRight size={14} className="breadcrumb-sep" />
            </>
          )}
          {!isGearWithoutBike && filterModel && (
            <>
              <Link to={`/bikes/${filterBrand}/${filterModel.toLowerCase().replace(/\s+/g, '-')}`} className="breadcrumb-link">
                {filterModel}
              </Link>
              <ChevronRight size={14} className="breadcrumb-sep" />
            </>
          )}
          <span className="breadcrumb-current">{catInfo.name}</span>
        </div>
      </div>

      <div className="collection-layout">
        <aside className={`collection-sidebar ${filtersOpen ? 'is-open' : ''}`}>
          <div className="sidebar-header">
            <span>Filters</span>
            <button type="button" className="sidebar-close mobile-only" onClick={() => setFiltersOpen(false)}><X size={18} /></button>
          </div>

          {/* Dedicated Category-Specific Attribute Filters */}
          {activeCategorySlug === 'helmets' && (
            <>
              <div className="filter-group">
                <h4 className="filter-group-title">Helmet Size</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {HELMET_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        const nextVal = helmetSize === sz ? '' : sz
                        setHelmetSize(nextVal)
                        setPage(1)
                        syncUrlParams({ helmetSize: nextVal, page: 1 })
                      }}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        border: `1px solid ${helmetSize === sz ? '#D62828' : '#CBD5E1'}`,
                        background: helmetSize === sz ? '#142D4E' : '#FFFFFF',
                        color: helmetSize === sz ? '#FFFFFF' : '#142D4E',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                      }}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-group">
                <h4 className="filter-group-title">Helmet Type</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter helmets by type"
                  value={helmetType}
                  onChange={(e) => {
                    setHelmetType(e.target.value)
                    setPage(1)
                    syncUrlParams({ helmetType: e.target.value, page: 1 })
                  }}
                >
                  <option value="">All Helmet Types</option>
                  {HELMET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </>
          )}

          {activeCategorySlug === 'tyres' && (
            <>
              <div className="filter-group">
                <h4 className="filter-group-title">Tyre Size (e.g. 90/90-17)</h4>
                <select
                  className="filter-select-input"
                  aria-label="Select tyre size"
                  value={TYRE_SIZES.includes(tyreSize) ? tyreSize : ''}
                  onChange={(e) => {
                    setTyreSize(e.target.value)
                    setPage(1)
                    syncUrlParams({ tyreSize: e.target.value, page: 1 })
                  }}
                  style={{ marginBottom: '0.45rem' }}
                >
                  <option value="">All Common Sizes</option>
                  {TYRE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input
                  type="text"
                  className="filter-price-input"
                  style={{ width: '100%' }}
                  placeholder="Or type size (90/90-17)"
                  aria-label="Custom tyre size"
                  value={tyreSize}
                  onChange={(e) => {
                    setTyreSize(e.target.value)
                    setPage(1)
                    syncUrlParams({ tyreSize: e.target.value, page: 1 })
                  }}
                />
              </div>

              <div className="filter-group">
                <h4 className="filter-group-title">Wheel Position</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter tyres by position"
                  value={tyrePosition}
                  onChange={(e) => {
                    setTyrePosition(e.target.value)
                    setPage(1)
                    syncUrlParams({ tyrePosition: e.target.value, page: 1 })
                  }}
                >
                  <option value="">Front &amp; Rear</option>
                  {TYRE_POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              <div className="filter-group">
                <h4 className="filter-group-title">Tube Type</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter tyres by tube type"
                  value={tubeType}
                  onChange={(e) => {
                    setTubeType(e.target.value)
                    setPage(1)
                    syncUrlParams({ tubeType: e.target.value, page: 1 })
                  }}
                >
                  <option value="">Tubeless &amp; Tube Type</option>
                  {TUBE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </>
          )}

          {activeCategorySlug === 'lighting' && (
            <>
              <div className="filter-group">
                <h4 className="filter-group-title">Light Type</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter lighting by type"
                  value={lightType}
                  onChange={(e) => {
                    setLightType(e.target.value)
                    setPage(1)
                    syncUrlParams({ lightType: e.target.value, page: 1 })
                  }}
                >
                  <option value="">All Light Types</option>
                  {LIGHT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <h4 className="filter-group-title">Fitment Scope</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter lighting by fitment scope"
                  value={fitmentMode}
                  onChange={(e) => {
                    setFitmentMode(e.target.value)
                    setPage(1)
                    syncUrlParams({ fitment: e.target.value, page: 1 })
                  }}
                >
                  <option value="all">All Lighting</option>
                  <option value="universal">Universal Fit</option>
                  <option value="compatible">Bike-Specific Fitment</option>
                </select>
              </div>
            </>
          )}

          {activeCategorySlug === 'engine-parts' && (
            <div className="filter-group">
              <h4 className="filter-group-title">Engine Part Type</h4>
              <select
                className="filter-select-input"
                aria-label="Filter engine parts by type"
                value={partType}
                onChange={(e) => {
                  setPartType(e.target.value)
                  setPage(1)
                  syncUrlParams({ partType: e.target.value, page: 1 })
                }}
              >
                <option value="">All Engine Components</option>
                {ENGINE_PART_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}

          {/* Product Brand Filter (helpful for Helmets, Tyres & all spares) */}
          <div className="filter-group">
            <h4 className="filter-group-title">Product Brand</h4>
            <input
              type="text"
              className="filter-price-input"
              style={{ width: '100%' }}
              placeholder="e.g. MRF, Axor, Bosch..."
              aria-label="Filter by product brand"
              value={filterProductBrand}
              onChange={(e) => {
                setFilterProductBrand(e.target.value)
                setPage(1)
                syncUrlParams({ productBrand: e.target.value, page: 1 })
              }}
            />
          </div>

          {/* Bike Make / Model / Year (hidden/optional when browsing Helmets or Tyres independently) */}
          {!isGearWithoutBike && (
            <>
              <div className="filter-group">
                <h4 className="filter-group-title">Motorcycle Make</h4>
                <select
                  className="filter-select-input"
                  aria-label="Filter by motorcycle make"
                  value={effectiveBrand}
                  onChange={(e) => {
                    const val = e.target.value
                    setBypassSavedBike(!val)
                    setFilterBrand(val)
                    setFilterModel('')
                    const comp = brandsList.find((c) => c.id === val || c.name === val)
                    if (comp) {
                      setSelectedBike({ companyId: comp.id, company: comp.name, modelId: '', model: '', year: filterYear })
                    } else {
                      clearSelectedBike()
                    }
                    setPage(1)
                    syncUrlParams({ brand: val, model: '', page: 1 })
                  }}
                >
                  <option value="">All Makes</option>
                  {brandsList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {selectedCompany && (
                <div className="filter-group">
                  <h4 className="filter-group-title">Bike Model</h4>
                  <select
                    className="filter-select-input"
                    aria-label="Filter by bike model"
                    value={effectiveModel}
                    onChange={(e) => {
                      const val = e.target.value
                      setFilterModel(val)
                      setFilterBrand(selectedCompany.id)
                      const mObj = (selectedCompany.models || []).find((m) => m.name === val || m.id === val)
                      setSelectedBike({
                        companyId: selectedCompany.id,
                        company: selectedCompany.name,
                        modelId: mObj?.id || '',
                        model: val,
                        year: filterYear,
                      })
                      setPage(1)
                      syncUrlParams({ brand: selectedCompany.id, model: val, page: 1 })
                    }}
                  >
                    <option value="">All Models</option>
                    {(selectedCompany.models || []).map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                  </select>
                </div>
              )}

              {(activeCategorySlug === 'engine-parts' || effectiveBrand) && (
                <div className="filter-group">
                  <h4 className="filter-group-title">Model Year</h4>
                  <select
                    className="filter-select-input"
                    aria-label="Filter by motorcycle year"
                    value={effectiveYear}
                    onChange={(e) => {
                      const val = e.target.value
                      setFilterYear(val)
                      if (selectedCompany || effectiveModel) {
                        setSelectedBike({
                          companyId: selectedCompany?.id || effectiveBrand,
                          company: selectedCompany?.name || effectiveBrand,
                          modelId: savedBike?.modelId || '',
                          model: effectiveModel,
                          year: val,
                        })
                      }
                      setPage(1)
                      syncUrlParams({ year: val, page: 1 })
                    }}
                  >
                    <option value="">All Years</option>
                    {YEAR_OPTIONS.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
                  </select>
                </div>
              )}
            </>
          )}

          <div className="filter-group">
            <h4 className="filter-group-title">Price Range (₹)</h4>
            <div className="filter-price-row">
              <input
                type="number"
                min="0"
                placeholder="Min"
                className="filter-price-input"
                aria-label="Minimum price"
                value={filterPrice.min}
                onChange={(e) => {
                  const val = e.target.value
                  setFilterPrice((p) => ({ ...p, min: val }))
                  setPage(1)
                  syncUrlParams({ minPrice: val, page: 1 })
                }}
              />
              <span style={{ color: 'var(--text-muted)' }}>—</span>
              <input
                type="number"
                min="0"
                placeholder="Max"
                className="filter-price-input"
                aria-label="Maximum price"
                value={filterPrice.max}
                onChange={(e) => {
                  const val = e.target.value
                  setFilterPrice((p) => ({ ...p, max: val }))
                  setPage(1)
                  syncUrlParams({ maxPrice: val, page: 1 })
                }}
              />
            </div>
          </div>

          <div className="filter-group">
            <h4 className="filter-group-title">Availability</h4>
            {['all', 'in-stock', 'out-of-stock'].map((val) => (
              <label key={val} className="filter-radio-label">
                <input
                  type="radio"
                  name="availability"
                  value={val}
                  checked={filterAvailability === val}
                  onChange={() => {
                    setFilterAvailability(val)
                    setPage(1)
                    syncUrlParams({ availability: val, page: 1 })
                  }}
                  className="filter-radio"
                />
                {val === 'all' ? 'All Items' : val === 'in-stock' ? 'In Stock' : 'Out of Stock'}
              </label>
            ))}
          </div>

          <div className="filter-group">
            <h4 className="filter-group-title">Browse Categories</h4>
            <div className="filter-category-list">
              <button
                type="button"
                className={`filter-category-item ${activeCategorySlug === 'all' ? 'is-active' : ''}`}
                onClick={() => navigate('/collections/all')}
              >
                <span>All Categories</span>
                <ChevronRight size={13} />
              </button>
              {categoriesList.map((cat) => (
                <button
                  type="button"
                  key={cat.slug}
                  className={`filter-category-item ${cat.slug === activeCategorySlug ? 'is-active' : ''}`}
                  onClick={() =>
                    navigate(
                      `/collections/${cat.slug}${!isGearWithoutBike && filterBrand ? `?brand=${filterBrand}${filterModel ? `&model=${encodeURIComponent(filterModel)}` : ''}` : ''}`
                    )
                  }
                >
                  <img src={cat.image} alt={cat.name} className="sidebar-cat-thumb" />
                  <span>{cat.name}</span>
                  <ChevronRight size={13} />
                </button>
              ))}
            </div>
          </div>
        </aside>

        <main className="collection-main">
          <div className="collection-page-header">
            <div>
              <h1 className="collection-page-title">
                {catInfo.image && (
                  <img src={catInfo.image} alt={catInfo.name} className="collection-header-thumb" />
                )}
                {catInfo.name}
              </h1>
              <p className="collection-page-desc">
                {catInfo.desc}
                {isGearWithoutBike ? ' Browse directly by size and attributes without selecting a motorcycle.' : ''}
              </p>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="active-filters-row">
              {activeFilters.map((f) => (
                <span key={f.type} className="active-filter-chip">
                  {f.label}
                  <button type="button" onClick={() => clearFilter(f.type)} aria-label={`Remove ${f.type} filter`}><X size={12} /></button>
                </span>
              ))}
            </div>
          )}

          <div className="collection-toolbar">
            <div className="collection-search-wrap">
              <Search size={15} className="collection-search-icon" />
              <input
                type="search"
                placeholder={activeCategorySlug === 'tyres' ? 'Search tyres or sizes (e.g. 90/90-17)...' : `Search ${catInfo.name}...`}
                className="collection-search-input"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value
                  setSearchQuery(val)
                  setPage(1)
                  syncUrlParams({ search: val, page: 1 })
                }}
              />
            </div>
            <div className="toolbar-right">
              <button type="button" className="filter-toggle-btn mobile-only" onClick={() => setFiltersOpen(true)}>
                <SlidersHorizontal size={15} /> Filters
              </button>
              <span className="result-count">
                {loading ? 'Loading…' : error ? 'Load error' : `${total} products`}
              </span>
              <select
                className="sort-select"
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value)
                  setPage(1)
                  syncUrlParams({ sort: e.target.value, page: 1 })
                }}
              >
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="collection-loading">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="product-card-skeleton" />
              ))}
            </div>
          ) : error ? (
            <div className="collection-empty" role="alert">
              <div className="collection-empty-icon">
                <AlertCircle size={36} color="#D62828" style={{ margin: '0 auto' }} />
              </div>
              <h3>Could not load products</h3>
              <p>{error}</p>
              <button type="button" className="button button-primary" onClick={loadProducts}>
                <RotateCcw size={15} /> Retry
              </button>
            </div>
          ) : hasLoaded && products.length === 0 ? (
            <div className="collection-empty">
              <div className="collection-empty-icon">🔍</div>
              <h3>{activeFilters.length ? 'No matching products' : activeCategorySlug === 'all' ? 'Our online catalog is coming soon' : 'No products in this category yet'}</h3>
              <p>
                {activeFilters.length > 0
                  ? 'No items matched your selected filters or search query. Clear filters or try another category.'
                  : activeCategorySlug === 'all'
                    ? 'Looking for a part? Send the workshop your motorcycle model and the part you need.'
                    : 'Check back soon or browse other categories.'}
              </p>
              {activeFilters.length > 0 ? (
                <button type="button" className="button button-primary" onClick={clearAllFilters}>
                  Clear All Filters
                </button>
              ) : activeCategorySlug === 'all' ? (
                <a href="https://wa.me/918667330747" target="_blank" rel="noreferrer" className="button button-primary">
                  Ask the workshop on WhatsApp
                </a>
              ) : (
                <Link to="/collections/all" className="button button-primary">
                  Browse All Categories
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="collection-product-grid">
                {products.map((product) => (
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
                        aria-label="Add to wishlist"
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
                      {product.attributeBadges?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.45rem' }}>
                          {product.attributeBadges.map((badge) => (
                            <span
                              key={badge}
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                                background: '#F1F5F9',
                                color: '#142D4E',
                              }}
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      )}
                      {product.fitmentBadge && !isGearWithoutBike && (
                        <p
                          className="collection-product-compat"
                          style={{
                            ...renderFitmentBadgeStyle(product.fitmentBadge.status),
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-block',
                          }}
                          title={product.fitmentBadge.detail}
                        >
                          {product.fitmentBadge.label}
                        </p>
                      )}
                      <div className="collection-product-footer">
                        <div className="collection-product-price">
                          <span className="price-main">{product.price}</span>
                        </div>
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
                ))}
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
                      syncUrlParams({ page: nextP })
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
                      syncUrlParams({ page: nextP })
                    }}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
