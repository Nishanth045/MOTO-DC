import { loadCheckout } from './lib/razorpay.js'
import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Routes, Route, useNavigate, Link, useLocation, Navigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  Heart,
  Search,
  ShoppingBag,
  Star,
  X,
  MapPin,
  Clock,
  Bike,
  Wrench,
  Truck,
  Award,
  Phone,
  MessageSquare,
  Headphones,
  Settings,
  CheckCircle,
  CreditCard,
  Banknote,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react'
import './home.css'
import './navigation.css'
import './cinematicHero.css'
import CinematicHeader from './CinematicHeader.jsx'
import CinematicHero from './CinematicHero.jsx'
import { bikeCompanies as STATIC_BIKE_COMPANIES, partCategories as STATIC_PART_CATEGORIES } from './data/bikeData.js'
import {
  addCartItem,
  createAddress,
  createOrder,
  previewOrder,
  createRazorpayOrder,
  createReview,
  getAddresses,
  getAuthCapabilities,
  getBikeBrands,
  getCart,
  getCategories,
  getPaymentConfig,
  getProductReviews,
  getProducts,
  getWishlist,
  loginCustomer,
  logoutCustomer,
  payOrder,
  registerCustomer,
  removeCartItem,
  requestCustomerEmailOtp,
  requestCustomerPhoneOtp,
  requestPasswordReset,
  resetPasswordWithOtp,
  toggleWishlistItem,
  updateCartItem,
  verifyCustomerEmailOtp,
  verifyCustomerPhoneOtp,
  verifyRazorpayPayment,
} from './lib/api.js'
import ProductOptionModal from './components/ProductOptionModal.jsx'
import {
  formatProductRecord,
  formatRupees,
  getNumericPrice,
  getSingleVariant,
  hasMultipleVariants,
  isProductPurchasable,
} from './lib/productFormat.js'
import {
  getSelectedBike,
  setSelectedBike,
  subscribeSelectedBike,
} from './lib/selectedBike.js'

const AdminLoginPage = React.lazy(() => import('./pages/admin/AdminLoginPage.jsx'))
const AdminOtpPage = React.lazy(() => import('./pages/admin/AdminOtpPage.jsx'))
const AdminProtectedRoute = React.lazy(() => import('./pages/admin/AdminProtectedRoute.jsx'))
const AdminOverview = React.lazy(() => import('./pages/admin/AdminOverview.jsx'))
const AdminProducts = React.lazy(() => import('./pages/admin/AdminProducts.jsx'))
const AdminOrders = React.lazy(() => import('./pages/admin/AdminOrders.jsx'))
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers.jsx'))
const AdminInventory = React.lazy(() => import('./pages/admin/AdminInventory.jsx'))
const AdminCategories = React.lazy(() => import('./pages/admin/AdminCategories.jsx'))
const AdminFitment = React.lazy(() => import('./pages/admin/AdminFitment.jsx'))
const AdminReports = React.lazy(() => import('./pages/admin/AdminReports.jsx'))
const AdminSettings = React.lazy(() => import('./pages/admin/AdminSettings.jsx'))
const AdminLiveUsers = React.lazy(() => import('./pages/admin/AdminLiveUsers.jsx'))
const Collection = React.lazy(() => import('./pages/Collection.jsx'))
const BikeCompany = React.lazy(() => import('./pages/BikeCompany.jsx'))
const BikeModel = React.lazy(() => import('./pages/BikeModel.jsx'))
const OrderTracking = React.lazy(() => import('./pages/OrderTracking.jsx'))

const POPULAR_BRAND_IDS = [
  'royal-enfield',
  'yamaha',
  'ktm',
  'honda',
  'bajaj',
  'tvs',
  'hero',
  'kawasaki',
]

const STORE_SERVICES = [
  {
    id: 'serv-1',
    title: 'Parts Consultation',
    desc: 'Speak directly with our workshop team to choose the right parts for your riding requirements.',
    icon: <Headphones size={22} />,
  },
  {
    id: 'serv-2',
    title: 'Compatibility Assistance',
    desc: 'Verify model and year fitment before ordering so you get direct bolt-on parts.',
    icon: <CheckCircle size={22} />,
  },
  {
    id: 'serv-3',
    title: 'Service Booking',
    desc: 'Book a workshop slot at our Coimbatore pitshop for part installation and maintenance.',
    icon: <Wrench size={22} />,
  },
  {
    id: 'serv-4',
    title: 'Installation Assistance',
    desc: 'Get technical guidance and fitment notes for you or your local mechanic.',
    icon: <Settings size={22} />,
  },
  {
    id: 'serv-5',
    title: 'Dealer & Bulk Enquiries',
    desc: 'Dedicated order support for motorcycle workshops, riding clubs, and trade partners.',
    icon: <Truck size={22} />,
  },
]

function resolveProductImage(item) {
  const raw = item?.image_url || item?.images?.[0]?.url || item?.image || ''
  if (!raw) return '/motodc_racing.jpg'
  if (raw.startsWith('http') || raw.startsWith('/')) return raw
  return `/${raw}`
}

function normalizeProduct(item, selectedBike = null) {
  const formatted = formatProductRecord(item, selectedBike)
  return {
    ...formatted,
    image: resolveProductImage(item),
  }
}

function expandServerCartItems(serverItems = []) {
  return serverItems.flatMap((item) => {
    const prod = normalizeProduct(item.product)
    const variantId = item.variantId || item.product?.variantId || null
    const variantLabel = item.variantLabel || item.product?.variantLabel || null
    const variantOptionName = item.product?.variantOptionName || null
    const entryObj = {
      ...prod,
      variantId,
      variantLabel,
      variantOptionName,
      cartKey: `${prod.id}::${variantId || ''}`,
    }
    return Array.from({ length: item.quantity }, () => entryObj)
  })
}

function ProductCard({
  product,
  isSaved,
  onSelect,
  onToggleWishlist,
  onAddToCart,
  cartLoading,
  badgeOverride,
  badgeRed,
}) {
  return (
    <article
      className="bike-card"
      onClick={() => onSelect(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(product)
        }
      }}
      role="button"
      tabIndex="0"
      aria-label={`Open quick view for ${product.name}`}
    >
      <div className="bike-image-wrap">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null
            e.currentTarget.src = '/motodc_racing.jpg'
          }}
        />
        {(badgeOverride || product.tag) && (
          <span className={`card-tag ${badgeRed ? 'is-red' : ''}`}>
            {badgeOverride || product.tag}
          </span>
        )}
        {product.stock > 0 ? (
          <span className="stock-badge in-stock">In Stock ({product.stock})</span>
        ) : (
          <span className="stock-badge out-stock">Out of Stock</span>
        )}
        <button
          type="button"
          className={`heart-float ${isSaved ? 'is-saved' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            onToggleWishlist(product)
          }}
          aria-label={`${isSaved ? 'Remove' : 'Save'} ${product.name}`}
        >
          <Heart
            size={16}
            fill={isSaved ? '#D62828' : 'none'}
            color={isSaved ? '#D62828' : 'currentColor'}
          />
        </button>
      </div>

      <div className="card-meta">
        <p className="card-brand">{product.brand}</p>
        <h3>{product.name}</h3>
        {product.compatible ? (
          <span className="card-fitment-line">
            Fits: <strong>{product.compatible}</strong>
          </span>
        ) : product.fitmentBadge?.status === 'unknown' ? (
          <span className="card-fitment-line" style={{ color: '#64748B' }}>
            {product.fitmentBadge.label}
          </span>
        ) : null}

        <div className="card-footer">
          <strong className="card-price">{product.price}</strong>
          <div className="card-actions">
            <button
              type="button"
              className="card-btn-quick"
              onClick={(e) => {
                e.stopPropagation()
                onSelect(product)
              }}
            >
              Quick View
            </button>
            <button
              type="button"
              className="card-btn-add"
              aria-label={hasMultipleVariants(product) ? `Select options for ${product.name}` : `Add ${product.name} to cart`}
              onClick={(e) => {
                e.stopPropagation()
                if (hasMultipleVariants(product)) {
                  onSelect(product)
                } else {
                  onAddToCart(product, getSingleVariant(product))
                }
              }}
              disabled={cartLoading || !isProductPurchasable(product)}
            >
              {!isProductPurchasable(product)
                ? 'Out of Stock'
                : hasMultipleVariants(product)
                  ? 'Select options'
                  : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const isAdminRoute = location.pathname.startsWith('/admin')

  const [cart, setCart] = useState([])
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('moto-dc-wishlist') || '[]')
    } catch {
      return []
    }
  })
  const [bikeCompanies, setBikeCompanies] = useState(STATIC_BIKE_COMPANIES)
  const [partCategories, setPartCategories] = useState(STATIC_PART_CATEGORIES)
  const [allProducts, setAllProducts] = useState([])
  const [catalog, setCatalog] = useState([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [catalogRetry, setCatalogRetry] = useState(0)
  const [cartLoading, setCartLoading] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  // Auth state
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login') // 'login' | 'signup' | 'forgot'
  const [authMethod, setAuthMethod] = useState('password') // 'password' | 'email' | 'phone'
  const [authStep, setAuthStep] = useState('identifier') // 'identifier' | 'otp'
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpTarget, setOtpTarget] = useState('')
  const [otpCapabilities, setOtpCapabilities] = useState({ email: true, emailConfigured: true, sms: false })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [account, setAccount] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('moto-dc-account') || 'null')
      const token = localStorage.getItem('moto-dc-access-token')
      if (!saved || !token || token === 'demo-token') {
        if (token === 'demo-token') {
          localStorage.removeItem('moto-dc-access-token')
          localStorage.removeItem('moto-dc-refresh-token')
          localStorage.removeItem('moto-dc-account')
        }
        return null
      }
      return saved
    } catch {
      return null
    }
  })
  const [toast, setToast] = useState('')

  // Checkout / Addresses / Payment state
  const [addressesList, setAddressesList] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [newAddressOpen, setNewAddressOpen] = useState(false)
  const [addressDraft, setAddressDraft] = useState({ name: '', phone: '', line1: '', city: '', state: '', postalCode: '' })
  const [couponCode, setCouponCode] = useState('')
  const [paymentConfig, setPaymentConfig] = useState({ razorpayEnabled: false, mode: 'unconfigured', codEnabled: true })
  const [paymentError, setPaymentError] = useState('')

  // Support modal state
  const [supportOpen, setSupportOpen] = useState(false)
  const [selectedService, setSelectedService] = useState('Parts Consultation')
  const [supportForm, setSupportForm] = useState({
    name: '',
    phone: '',
    bike: '',
    message: '',
  })

  // Bike configurator state (Brand, Model & optional Year persistence)
  const [savedBike, setSavedBike] = useState(() => getSelectedBike())
  const [finder, setFinder] = useState(() => {
    const existing = getSelectedBike()
    return {
      company: existing?.company || '',
      model: existing?.model || '',
      year: existing?.year || '',
    }
  })

  useEffect(() => {
    return subscribeSelectedBike((next) => {
      setSavedBike(next)
      if (next) {
        setFinder({
          company: next.company || '',
          model: next.model || '',
          year: next.year || '',
        })
      }
    })
  }, [])
  const [searchBrandQuery, setSearchBrandQuery] = useState('')
  const [showAllBrands, setShowAllBrands] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)

  // Live search
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef(null)
  const searchDebounce = useRef(null)

  // Active category filter
  const [activeCategory, setActiveCategory] = useState(null)

  // Payment modal
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('COD')
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [confirmedOrder, setConfirmedOrder] = useState(null)

  // Product reviews (loaded from backend API only)
  const [productReviews, setProductReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewBody, setReviewBody] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')

  useEffect(() => {
    if (!selectedProduct?.id) {
      setProductReviews([])
      setReviewError('')
      setReviewBody('')
      setReviewRating(5)
      return
    }
    setReviewsLoading(true)
    getProductReviews(selectedProduct.id)
      .then((res) => setProductReviews(res?.items || []))
      .catch(() => setProductReviews([]))
      .finally(() => setReviewsLoading(false))
  }, [selectedProduct])

  const submitReview = async (e) => {
    e.preventDefault()
    if (!selectedProduct?.id) return
    setReviewSubmitting(true)
    setReviewError('')
    try {
      const result = await createReview({
        productId: selectedProduct.id,
        rating: Number(reviewRating),
        body: reviewBody.trim() || undefined,
      })
      setProductReviews((prev) => [result, ...prev])
      setReviewBody('')
      setToast('Thank you. Your verified review has been published.')
      window.setTimeout(() => setToast(''), 3000)
    } catch (err) {
      setReviewError(err.message || 'Failed to submit review')
    } finally {
      setReviewSubmitting(false)
    }
  }

  // Load live catalog, bike brands, categories & payment capabilities from backend API
  useEffect(() => {
    let cancelled = false
    if (isAdminRoute) return
    setCatalogLoading(true)
    setCatalogError('')
    getProducts({ limit: 40 })
      .then((items) => {
        if (cancelled) return
        const normalized = Array.isArray(items?.items) ? items.items.map(normalizeProduct) : []
        setAllProducts(normalized)
        setCatalog(normalized)
        setCatalogError('')
      })
      .catch((err) => {
        if (!cancelled) setCatalogError(err?.message || 'Unable to connect to store server')
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false)
      })

    getBikeBrands(true)
      .then((rows) => {
        if (!cancelled && Array.isArray(rows) && rows.length > 0) setBikeCompanies(rows)
      })
      .catch(() => {})

    getCategories()
      .then((rows) => {
        if (!cancelled && Array.isArray(rows) && rows.length > 0) setPartCategories(rows)
      })
      .catch(() => {})

    getPaymentConfig()
      .then((cfg) => {
        if (!cancelled && cfg) setPaymentConfig(cfg)
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [isAdminRoute, catalogRetry])

  // Load persisted Cart, Wishlist & Saved Addresses when authenticated
  useEffect(() => {
    if (!account || isAdminRoute) return
    let cancelled = false
    getCart()
      .then((result) => {
        if (!cancelled && Array.isArray(result?.items)) {
          setCart(expandServerCartItems(result.items))
        }
      })
      .catch(() => {})

    getWishlist()
      .then((items) => {
        if (!cancelled && Array.isArray(items)) {
          const ids = items.map((entry) => (typeof entry === 'string' ? entry : entry.id)).filter(Boolean)
          setWishlist(ids)
        }
      })
      .catch(() => {})

    getAddresses()
      .then((items) => {
        if (!cancelled && Array.isArray(items)) {
          setAddressesList(items)
          const def = items.find((a) => a.isDefault) || items[0]
          if (def) setSelectedAddressId(def.id)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [account, isAdminRoute])

  // Sync authoritative server cart prices & stock whenever signed-in user opens Cart Drawer
  useEffect(() => {
    if (!cartOpen || !account) return
    getCart()
      .then((result) => {
        if (Array.isArray(result?.items)) {
          setCart(expandServerCartItems(result.items))
        }
      })
      .catch(() => {})
  }, [cartOpen, account])

  // Persist anonymous wishlist cache locally
  useEffect(() => {
    localStorage.setItem('moto-dc-wishlist', JSON.stringify(wishlist))
  }, [wishlist])

  // Scroll back-to-top listener
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Search debounce for instant suggestions & homepage filtering
  const handleSearchChange = (value) => {
    setSearchQuery(value)
    clearTimeout(searchDebounce.current)
    searchDebounce.current = window.setTimeout(async () => {
      setCatalogLoading(true)
      try {
        const result = await getProducts({
          search: value || undefined,
          category: activeCategory || undefined,
        })
        if (Array.isArray(result?.items)) {
          setCatalog(result.items.map(normalizeProduct))
        } else {
          const q = value.toLowerCase()
          setCatalog(
            allProducts.filter((p) => {
              const catMatch = !activeCategory || p.categorySlug === activeCategory
              return (
                catMatch &&
                (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q))
              )
            })
          )
        }
      } catch {
        const q = value.toLowerCase()
        setCatalog(
          allProducts.filter((p) => {
            const catMatch = !activeCategory || p.categorySlug === activeCategory
            return (
              catMatch &&
              (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q))
            )
          })
        )
      } finally {
        setCatalogLoading(false)
      }
    }, 320)
  }

  const clearSearch = () => {
    setSearchQuery('')
    handleSearchChange('')
  }

  // Category filter on homepage Best Sellers / Catalog section
  const applyCategory = async (slug) => {
    setActiveCategory(slug)
    setSearchQuery('')
    setCatalogLoading(true)
    scrollTo('shop-parts')
    try {
      const result = await getProducts({ category: slug || undefined })
      if (Array.isArray(result?.items) && result.items.length > 0) {
        setCatalog(result.items.map(normalizeProduct))
      } else {
        setCatalog(
          slug
            ? allProducts.filter((p) => p.categorySlug === slug)
            : allProducts
        )
      }
    } catch {
      setCatalog(
        slug
          ? allProducts.filter((p) => p.categorySlug === slug)
          : allProducts
      )
    } finally {
      setCatalogLoading(false)
    }
  }

  const clearCategory = () => applyCategory(null)

  useEffect(() => {
    const onOpenAuth = (evt) => openAuth(evt?.detail || 'login')
    const onOpenPayment = (evt) => {
      const targetOrder = evt?.detail
      if (!targetOrder?.id) return
      setPaymentError('')
      setPaymentMethod(paymentConfig.razorpayEnabled ? 'RAZORPAY' : 'COD')
      setPaymentOpen(targetOrder)
    }
    window.addEventListener('motodc:open-auth', onOpenAuth)
    window.addEventListener('motodc:open-payment', onOpenPayment)
    return () => {
      window.removeEventListener('motodc:open-auth', onOpenAuth)
      window.removeEventListener('motodc:open-payment', onOpenPayment)
    }
  }, [paymentConfig.razorpayEnabled])

  // Auth actions
  useEffect(() => {
    if (!authOpen) return
    let cancelled = false
    getAuthCapabilities()
      .then((caps) => {
        if (cancelled || !caps || typeof caps !== 'object') return
        const smsEnabled = Boolean(caps.sms)
        setOtpCapabilities({
          email: caps.email !== false,
          emailConfigured: caps.emailConfigured !== false,
          sms: smsEnabled,
        })
        if (!smsEnabled) {
          setAuthMethod((current) => (current === 'phone' ? 'email' : current))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [authOpen])

  const openAuth = (mode = 'login') => {
    setAuthMode(mode)
    setAuthMethod(mode === 'forgot' ? 'email' : 'password')
    setAuthStep('identifier')
    setAuthError('')
    setOtp('')
    setOtpSent(false)
    setOtpTarget('')
    setPassword('')
    setConfirmPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
    setAuthOpen(true)
  }

  const completeAuthSession = async (authData, customMsg) => {
    if (!authData?.user || !authData?.accessToken || authData.accessToken === 'demo-token') {
      throw new Error('Could not verify your session with the server. Please try again.')
    }
    localStorage.setItem('moto-dc-account', JSON.stringify(authData.user))
    localStorage.setItem('moto-dc-access-token', authData.accessToken)
    if (authData.refreshToken) {
      localStorage.setItem('moto-dc-refresh-token', authData.refreshToken)
    }
    setPassword('')
    setConfirmPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
    setAccount(authData.user)
    setAuthOpen(false)
    window.dispatchEvent(new CustomEvent('motodc:auth-changed', { detail: { account: authData.user } }))
    setToast(customMsg || (authMode === 'signup' ? 'Your Moto DC account is ready' : 'Welcome back to Moto DC'))
    window.setTimeout(() => setToast(''), 3000)

    // Sync any guest cart items into persisted Supabase cart on login, then load authoritative server cart
    if (cart.length > 0) {
      const grouped = cart.reduce((acc, item) => {
        const key = item.cartKey || `${item.id}::${item.variantId || ''}`
        if (!acc[key]) {
          acc[key] = { productId: item.id, variantId: item.variantId || null, quantity: 0 }
        }
        acc[key].quantity += 1
        return acc
      }, {})
      try {
        const saved = await getCart()
        for (const entry of Object.values(grouped)) {
          const existing = saved.items.find((item) => item.productId === entry.productId && (item.variantId || null) === entry.variantId)
          await addCartItem(entry.productId, (existing?.quantity || 0) + entry.quantity, entry.variantId)
        }
      } catch {
        setToast('Some items could not be added. Please check the quantities in your cart.')
      }
      try {
        const synced = await getCart()
        if (Array.isArray(synced?.items)) {
          setCart(expandServerCartItems(synced.items))
        }
      } catch {}
    }
  }

  const submitPasswordAuth = async (event) => {
    event.preventDefault()
    if (authMode === 'signup' && password !== confirmPassword) {
      setAuthError('Passwords do not match. Please enter the same password in both fields.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    try {
      if (authMode === 'signup') {
        const data = await registerCustomer({ name: fullName, email, password })
        if (!data?.verificationRequired) throw new Error('Unable to start verification. Please try again.')
        setEmail(data.email)
        setOtpTarget(data.email)
        setOtpSent(true)
        setOtp('')
        setAuthStep('otp')
      } else {
        const data = await loginCustomer({ email, password })
        await completeAuthSession(data, `Welcome back, ${data.user?.name || 'Rider'}`)
      }
    } catch (error) {
      setAuthError(error.message || 'Authentication failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const submitForgotRequest = async (event) => {
    event.preventDefault()
    setAuthLoading(true)
    setAuthError('')
    try {
      await requestPasswordReset(email)
      setAuthStep('reset')
      setToast('If an account exists, a 6-digit reset code was sent to your email.')
      window.setTimeout(() => setToast(''), 4000)
    } catch (error) {
      setAuthError(error.message || 'Unable to request password reset')
    } finally {
      setAuthLoading(false)
    }
  }

  const submitPasswordReset = async (event) => {
    event.preventDefault()
    if (newPassword !== confirmNewPassword) {
      setAuthError('Passwords do not match. Please confirm your new password.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    try {
      await resetPasswordWithOtp({ email, code: otp, newPassword })
      setAuthMode('login')
      setAuthMethod('password')
      setAuthStep('identifier')
      setOtp('')
      setNewPassword('')
      setConfirmNewPassword('')
      setToast('Password reset successful. Sign in with your new password.')
      window.setTimeout(() => setToast(''), 4000)
    } catch (error) {
      setAuthError(error.message || 'Password reset failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const requestOtp = async (event) => {
    event.preventDefault()
    const isEmail = authMethod === 'email' || authMode === 'signup'
    if (!isEmail && !otpCapabilities.sms) {
      setOtpSent(false)
      setAuthError('Phone OTP is unavailable because SMS delivery is not configured. Use Email OTP or Password to sign in.')
      return
    }

    const target = isEmail
      ? email.trim().toLowerCase()
      : phone.replace(/[\s()-]/g, '').trim()

    if (!target) {
      setAuthError(isEmail ? 'Enter a valid email address.' : 'Enter a valid phone number.')
      return
    }

    setAuthLoading(true)
    setAuthError('')
    setOtpSent(false)
    try {
      const result = isEmail
        ? await requestCustomerEmailOtp(target)
        : await requestCustomerPhoneOtp(target)
      const confirmedTarget = result?.email || target
      if (isEmail) setEmail(confirmedTarget)
      else setPhone(confirmedTarget)
      setOtpTarget(confirmedTarget)
      setOtpSent(true)
      setOtp('')
      setAuthStep('otp')
      setToast(`Code sent to ${confirmedTarget}`)
      window.setTimeout(() => setToast(''), 3500)
    } catch (error) {
      setOtpSent(false)
      setAuthError(error.message || 'Could not send verification code. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const verifyOtp = async (event) => {
    event.preventDefault()
    const isEmail = authMethod === 'email' || authMode === 'signup'
    if (!isEmail && !otpCapabilities.sms) {
      setAuthError('Phone OTP is unavailable because SMS delivery is not configured.')
      return
    }

    const target = otpTarget || (isEmail ? email.trim().toLowerCase() : phone.replace(/[\s()-]/g, '').trim())
    const cleanCode = otp.trim()
    if (!/^\d{6}$/.test(cleanCode)) {
      setAuthError('Please enter the 6-digit verification code.')
      return
    }

    setAuthLoading(true)
    setAuthError('')
    try {
      const data = authMode === 'signup'
        ? await registerCustomer({ name: fullName, email: target, password, code: cleanCode })
        : isEmail
          ? await verifyCustomerEmailOtp(target, cleanCode)
          : await verifyCustomerPhoneOtp(target, cleanCode)
      await completeAuthSession(data)
      setOtpSent(false)
      setOtpTarget('')
      setOtp('')
    } catch (error) {
      setAuthError(error.message || 'Invalid or expired verification code')
    } finally {
      setAuthLoading(false)
    }
  }

  const signOut = async () => {
    const refreshToken = localStorage.getItem('moto-dc-refresh-token')
    if (refreshToken) {
      await logoutCustomer(refreshToken).catch(() => {})
    }
    localStorage.removeItem('moto-dc-account')
    localStorage.removeItem('moto-dc-access-token')
    localStorage.removeItem('moto-dc-refresh-token')
    setAccount(null)
    setConfirmedOrder(null)
    setPaymentOpen(false)
    setCouponCode('')
    setCart([])
    setAddressesList([])
    setSelectedAddressId('')
    window.dispatchEvent(new CustomEvent('motodc:auth-changed', { detail: { account: null } }))
    setToast('Signed out successfully')
    window.setTimeout(() => setToast(''), 2800)
  }

  // Cart & Wishlist actions
  const addToCart = async (product, chosenVariant = null) => {
    if (!product) return false
    setConfirmedOrder(null)
    const targetVariant = chosenVariant || getSingleVariant(product)
    if (hasMultipleVariants(product) && !targetVariant) {
      setSelectedProduct(product)
      return false
    }

    const availableStock = targetVariant
      ? Number(targetVariant.stock ?? 0)
      : Number(product.stock ?? 0)
    const labelName = targetVariant ? `${product.name} (${targetVariant.label})` : product.name

    if (availableStock <= 0) {
      setToast(`${labelName} is currently out of stock`)
      window.setTimeout(() => setToast(''), 3200)
      return false
    }

    const variantId = targetVariant?.id || product.variantId || null
    const cartKey = `${product.id}::${variantId || ''}`

    if (account) {
      setCartLoading(true)
      try {
        const currentQty = cart.filter((item) => (item.cartKey || `${item.id}::${item.variantId || ''}`) === cartKey).length
        const result = await addCartItem(product.id, currentQty + 1, variantId)
        if (!Array.isArray(result?.items)) {
          throw new Error('Could not confirm cart update with the server')
        }
        setCart(expandServerCartItems(result.items))
        setToast(`${labelName} added to cart`)
        window.setTimeout(() => setToast(''), 2800)
        return true
      } catch (error) {
        setToast(error.message || 'Could not add item to cart')
        window.setTimeout(() => setToast(''), 3400)
        return false
      } finally {
        setCartLoading(false)
      }
    }

    const guestQty = cart.filter((item) => (item.cartKey || `${item.id}::${item.variantId || ''}`) === cartKey).length
    if (guestQty >= availableStock) {
      setToast(`Only ${availableStock} unit${availableStock === 1 ? '' : 's'} of ${labelName} available`)
      window.setTimeout(() => setToast(''), 3200)
      return false
    }
    const cartEntry = targetVariant
      ? {
          ...product,
          variantId: targetVariant.id,
          variantLabel: targetVariant.label,
          variantOptionName: targetVariant.optionName || 'Option',
          numericPrice: Number(targetVariant.price),
          price_raw: Number(targetVariant.price),
          price: formatRupees(targetVariant.price),
          stock: availableStock,
          cartKey,
        }
      : { ...product, cartKey }
    setCart((c) => [...c, cartEntry])
    setToast(`${labelName} added to cart`)
    window.setTimeout(() => setToast(''), 2800)
    return true
  }

  const handleBuyNow = async (product, chosenVariant = null) => {
    const added = await addToCart(product, chosenVariant)
    if (added) {
      setCartOpen(true)
    }
    return added
  }

  const toggleWishlist = async (product) => {
    if (account) {
      try {
        const items = await toggleWishlistItem(product.id)
        const ids = Array.isArray(items)
          ? items.map((entry) => (typeof entry === 'string' ? entry : entry.id)).filter(Boolean)
          : []
        setWishlist(ids)
        const nowSaved = ids.includes(product.id)
        setToast(nowSaved ? `${product.name} saved to wishlist` : `${product.name} removed from wishlist`)
        window.setTimeout(() => setToast(''), 2800)
        return
      } catch (err) {
        setToast(err.message || 'Could not update wishlist')
        window.setTimeout(() => setToast(''), 2800)
        return
      }
    }

    const exists = wishlist.includes(product.id)
    setWishlist((c) => (exists ? c.filter((id) => id !== product.id) : [...c, product.id]))
    setToast(exists ? `${product.name} removed from wishlist` : `${product.name} saved to wishlist`)
    window.setTimeout(() => setToast(''), 2800)
  }

  const removeFromCart = async (product) => {
    const variantId = product.variantId || null
    const cartKey = product.cartKey || `${product.id}::${variantId || ''}`
    setCartLoading(true)
    try {
      if (account) {
        const result = await removeCartItem(product.id, variantId)
        if (Array.isArray(result?.items)) {
          setCart(expandServerCartItems(result.items))
        }
      } else {
        setCart((c) => c.filter((entry) => (entry.cartKey || `${entry.id}::${entry.variantId || ''}`) !== cartKey))
      }
    } catch (error) {
      setToast(error.message || 'Failed to update cart')
    } finally {
      setCartLoading(false)
    }
  }

  const updateCartQuantity = async (product, delta) => {
    const variantId = product.variantId || null
    const cartKey = product.cartKey || `${product.id}::${variantId || ''}`
    const currentQty = cart.filter((item) => (item.cartKey || `${item.id}::${item.variantId || ''}`) === cartKey).length
    const nextQty = currentQty + delta
    if (nextQty <= 0) {
      await removeFromCart(product)
      return
    }

    if (account) {
      setCartLoading(true)
      try {
        const result = await updateCartItem(product.id, nextQty, variantId)
        if (!Array.isArray(result?.items)) {
          throw new Error('Could not confirm cart quantity update with the server')
        }
        setCart(expandServerCartItems(result.items))
      } catch (error) {
        setToast(error.message || 'Could not update cart quantity')
        window.setTimeout(() => setToast(''), 3400)
      } finally {
        setCartLoading(false)
      }
      return
    }

    if (delta > 0 && typeof product.stock === 'number' && nextQty > product.stock) {
      setToast(`Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} available`)
      window.setTimeout(() => setToast(''), 3200)
      return
    }

    if (delta > 0) {
      setCart((c) => [...c, product])
    } else {
      setCart((c) => {
        const idx = c.findIndex((entry) => (entry.cartKey || `${entry.id}::${entry.variantId || ''}`) === cartKey)
        if (idx < 0) return c
        return [...c.slice(0, idx), ...c.slice(idx + 1)]
      })
    }
  }

  const saveNewAddress = async (e) => {
    e.preventDefault()
    try {
      const created = await createAddress({ ...addressDraft, isDefault: true })
      setAddressesList((prev) => [created, ...prev])
      setSelectedAddressId(created.id)
      setNewAddressOpen(false)
      setAddressDraft({ name: '', phone: '', line1: '', city: '', state: '', postalCode: '' })
      setToast('Delivery address saved')
      window.setTimeout(() => setToast(''), 2500)
    } catch (err) {
      setToast(err.message || 'Please check address fields')
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  // Checkout & Verified Payment
  const checkout = async () => {
    if (!account) {
      setCartOpen(false)
      openAuth('login')
      setToast('Sign in to your Moto DC account to place your order')
      window.setTimeout(() => setToast(''), 3200)
      return
    }
    if (!selectedAddressId || newAddressOpen) {
      setNewAddressOpen(true)
      setToast('Please add a delivery address before placing your order')
      window.setTimeout(() => setToast(''), 3400)
      return
    }
    setCartLoading(true)
    setPaymentError('')
    try {
      const idempotencyKey = window.crypto?.randomUUID ? window.crypto.randomUUID() : `idem_${Date.now()}`
      const details = { addressId: selectedAddressId, couponCode: couponCode.trim() || undefined }
      const preview = await previewOrder(details)
      if (!preview?.quote) throw new Error('Please refresh your cart and try again.')
      setConfirmedOrder(null)
      setPaymentMethod(paymentConfig.codEnabled === false ? 'RAZORPAY' : 'COD')
      setPaymentOpen({ ...preview, details, idempotencyKey })
    } catch (error) {
      setToast(error.message || 'Checkout could not be completed')
      window.setTimeout(() => setToast(''), 3500)
    } finally {
      setCartLoading(false)
    }
  }

  const confirmPayment = async () => {
    if (paymentLoading || (!paymentOpen?.id && !paymentOpen?.quote)) return
    setPaymentLoading(true)
    setPaymentError('')
    try {
      if (paymentMethod === 'COD') {
        const completed = paymentOpen.quote
          ? await createOrder({
              ...paymentOpen.details, method: 'COD', quote: paymentOpen.quote,
            }, paymentOpen.idempotencyKey)
          : (await payOrder(paymentOpen.id, 'COD'))?.order
        if (completed?.status !== 'CONFIRMED') throw new Error('Could not confirm the order. Please check My Orders.')
        if (paymentOpen.quote) {
          setCart([])
          setCouponCode('')
          setConfirmedOrder(completed)
        }
        setPaymentOpen(false)
        setPaymentLoading(false)
        window.dispatchEvent(new CustomEvent('motodc:order-updated', { detail: completed }))
        return
      }

      if (!paymentConfig.razorpayEnabled) throw new Error('Online payments are unavailable.')
      const Checkout = await loadCheckout()
      const pending = paymentOpen.quote
        ? await createOrder({ ...paymentOpen.details, method: 'RAZORPAY', quote: paymentOpen.quote }, paymentOpen.idempotencyKey)
        : paymentOpen
      if (pending?.status !== 'PAYMENT_PENDING') throw new Error('Check the current payment status in My Orders.')
      if (paymentOpen.quote) {
        setCart([])
        setCouponCode('')
        setPaymentOpen(pending)
      }
      const rzpOrder = await createRazorpayOrder(pending.id)
      setPaymentOpen({ ...pending, onlineStarted: true })
      const rzp = new Checkout({
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'Moto DC Pitshop',
        description: `Order ${pending.number}`,
        order_id: rzpOrder.razorpayOrderId,
        prefill: {
          name: account?.name || '',
          email: account?.email || '',
          contact: account?.phone || '',
        },
        theme: { color: '#142D4E' },
        handler: async (rzpResponse) => {
          try {
            const verified = await verifyRazorpayPayment({
              orderId: pending.id,
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
              razorpay_signature: rzpResponse.razorpay_signature,
            })
            const completed = verified?.order
            if (completed?.payment?.status !== 'CAPTURED') throw new Error('Check payment status in My Orders before retrying.')
            if (cartOpen) setConfirmedOrder(completed)
            setPaymentOpen(false)
            window.dispatchEvent(new CustomEvent('motodc:order-updated', { detail: completed }))
          } catch (verifyErr) {
            setPaymentError(verifyErr.message || 'Signature verification failed')
          } finally {
            setPaymentLoading(false)
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentError('Checkout closed. Check My Orders before retrying payment.')
            setPaymentLoading(false)
          },
        },
      })
      rzp.on('payment.failed', (resp) => {
        setPaymentError(resp?.error?.description || 'Payment failed in Razorpay Checkout')
      })
      rzp.open()
    } catch (error) {
      setPaymentError(error.message || 'Payment gateway could not initiate checkout')
      setPaymentLoading(false)
    }
  }

  // Support form handler
  const handleSupportSubmit = (e) => {
    e.preventDefault()
    setSupportOpen(false)
    setToast(
      `Consultation requested for ${supportForm.bike || 'your motorcycle'}. Our team will reach out shortly.`
    )
    setSupportForm({ name: '', phone: '', bike: '', message: '' })
    window.setTimeout(() => setToast(''), 4000)
  }

  // Scroll helper
  const scrollTo = (id) => {
    if (window.location.pathname !== '/') {
      navigate('/')
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }, 100)
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const updateFinder = (field, value) => {
    setFinder((c) => ({
      ...c,
      [field]: value,
      ...(field === 'company' ? { model: '' } : {}),
    }))
  }

  const selectedFinderCompany = useMemo(
    () => bikeCompanies.find((c) => c.name === finder.company || c.id === finder.company),
    [bikeCompanies, finder.company]
  )

  const selectedFinderModel = useMemo(
    () => selectedFinderCompany?.models.find((m) => m.name === finder.model || m.id === finder.model),
    [selectedFinderCompany, finder.model]
  )

  const finderPreview = useMemo(() => {
    if (selectedFinderModel) {
      return {
        image: selectedFinderModel.hasVerifiedImage
          ? selectedFinderModel.image
          : '/images/bikes/placeholder.webp',
        brand: selectedFinderCompany.name,
        model: selectedFinderModel.name,
        note: selectedFinderModel.hasVerifiedImage
          ? 'Model Studio View'
          : 'Studio Photo Unavailable · Neutral Placeholder',
      }
    }
    if (selectedFinderCompany) {
      return {
        image: selectedFinderCompany.image,
        brand: selectedFinderCompany.name,
        model: selectedFinderCompany.featuredModel,
        note: `${selectedFinderCompany.models.length} Models Available`,
      }
    }
    return {
      image: '/images/bikes/royal-enfield.webp',
      brand: 'Royal Enfield',
      model: 'Classic 350',
      note: 'Select a brand & model to preview',
    }
  }, [selectedFinderCompany, selectedFinderModel])

  const submitFinder = (event) => {
    event.preventDefault()
    if (!selectedFinderCompany) return
    setSelectedBike({
      companyId: selectedFinderCompany.id,
      company: selectedFinderCompany.name,
      modelId: selectedFinderModel?.id || '',
      model: selectedFinderModel?.name || '',
      year: finder.year || '',
    })
    if (selectedFinderModel) {
      const yearQs = finder.year ? `?year=${encodeURIComponent(finder.year)}` : ''
      navigate(`/bikes/${selectedFinderCompany.id}/${selectedFinderModel.id}${yearQs}`)
    } else {
      navigate(`/bikes/${selectedFinderCompany.id}`)
    }
  }

  const popularBrands = useMemo(
    () =>
      POPULAR_BRAND_IDS.map((id) => bikeCompanies.find((b) => b.id === id)).filter(Boolean),
    [bikeCompanies]
  )

  const filteredBrands = useMemo(() => {
    const q = searchBrandQuery.trim().toLowerCase()
    if (q) {
      return bikeCompanies.filter((b) => b.name.toLowerCase().includes(q))
    }
    if (showAllBrands) {
      return bikeCompanies
    }
    return popularBrands
  }, [searchBrandQuery, showAllBrands, popularBrands, bikeCompanies])

  const newArrivals = useMemo(() => allProducts.slice(0, 4), [allProducts])

  const trendingAccessories = useMemo(() => {
    const accSlugs = ['accessories', 'lighting', 'exhaust', 'suspension', 'clutch-parts']
    const matched = allProducts.filter((p) => accSlugs.includes(p.categorySlug))
    return (matched.length >= 4 ? matched : allProducts).slice(0, 4)
  }, [allProducts])

  const activeCategoryLabel =
    partCategories.find((c) => c.slug === activeCategory)?.name || 'Filtered Parts'

  // Completely separate and protected Admin Portal architecture
  if (isAdminRoute) {
    return (
      <React.Suspense fallback={<p className="catalog-status" role="status">Loading…</p>}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/verify-otp" element={<AdminOtpPage />} />
        <Route path="/admin/dashboard" element={<AdminProtectedRoute><AdminOverview /></AdminProtectedRoute>} />
        <Route path="/admin/products" element={<AdminProtectedRoute><AdminProducts /></AdminProtectedRoute>} />
        <Route path="/admin/products/new" element={<AdminProtectedRoute><AdminProducts openNewModal /></AdminProtectedRoute>} />
        <Route path="/admin/orders" element={<AdminProtectedRoute><AdminOrders /></AdminProtectedRoute>} />
        <Route path="/admin/customers" element={<AdminProtectedRoute><AdminUsers /></AdminProtectedRoute>} />
        <Route path="/admin/inventory" element={<AdminProtectedRoute><AdminInventory /></AdminProtectedRoute>} />
        <Route path="/admin/categories" element={<AdminProtectedRoute><AdminCategories /></AdminProtectedRoute>} />
        <Route path="/admin/fitment" element={<AdminProtectedRoute><AdminFitment /></AdminProtectedRoute>} />
        <Route path="/admin/reports" element={<AdminProtectedRoute><AdminReports /></AdminProtectedRoute>} />
        <Route path="/admin/settings" element={<AdminProtectedRoute><AdminSettings /></AdminProtectedRoute>} />
        <Route path="/admin/users" element={<AdminProtectedRoute><AdminUsers /></AdminProtectedRoute>} />
        <Route path="/admin/analytics" element={<AdminProtectedRoute><AdminReports /></AdminProtectedRoute>} />
        <Route path="/admin/live-users" element={<AdminProtectedRoute><AdminLiveUsers /></AdminProtectedRoute>} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
      </React.Suspense>
    )
  }

  return (
    <div className="app-shell">
      {/* ── 1, 2, 3: Header, Large Search Bar with Product Suggestions & Mega Menus ── */}
      <CinematicHeader
        navigate={navigate}
        scrollTo={scrollTo}
        account={account}
        openAuth={openAuth}
        signOut={signOut}
        wishlist={wishlist}
        cart={cart}
        setCartOpen={setCartOpen}
        searchQuery={searchQuery}
        handleSearchChange={handleSearchChange}
        clearSearch={clearSearch}
        searchInputRef={searchInputRef}
        updateFinder={updateFinder}
        catalog={allProducts}
        onSelectProduct={setSelectedProduct}
      />

      <React.Suspense fallback={<p className="catalog-status" role="status">Loading…</p>}>
      <Routes>
        {/* Dedicated Collection pages */}
        <Route
          path="/collections/:category"
          element={
            <Collection
              onAddToCart={addToCart}
              onBuyNow={handleBuyNow}
              onAddToWishlist={toggleWishlist}
              onSelectProduct={setSelectedProduct}
              wishlist={wishlist}
            />
          }
        />
        {/* Bike Company selection page */}
        <Route path="/bikes/:company" element={<BikeCompany />} />
        {/* Bike Model compatible parts page */}
        <Route
          path="/bikes/:company/:model"
          element={
            <BikeModel
              onAddToCart={addToCart}
              onBuyNow={handleBuyNow}
              onAddToWishlist={toggleWishlist}
              onSelectProduct={setSelectedProduct}
              wishlist={wishlist}
            />
          }
        />
        {/* Customer Orders & Tracking */}
        <Route path="/orders" element={<OrderTracking />} />
        <Route path="/orders/track" element={<OrderTracking />} />
        <Route path="/orders/track/:orderNumber" element={<OrderTracking />} />

        {/* Redesigned Customer-Facing Homepage */}
        <Route
          path="/"
          element={
            <main id="main-content" tabIndex="-1">
              {/* ── 4. Motorcycle Banner Carousel ── */}
              <CinematicHero
                scrollTo={scrollTo}
                onExploreAccessories={() => scrollTo('categories')}
              />

              {/* ── 5. Shop By Bike (Throttlerz-Inspired Split Showcase) ── */}
              <section className="bike-finder-band" id="find-parts" aria-label="Shop By Bike">
                <div className="finder-throttlerz-card">
                  {/* Left: Large Studio Motorcycle Preview */}
                  <div className="finder-preview-stage">
                    <div className="finder-preview-head">
                      <span className="finder-preview-pill">
                        <Bike size={15} color="#D62828" />
                        {finderPreview.brand} &bull; {finderPreview.model}
                      </span>
                      <span className="finder-preview-sub">{finderPreview.note}</span>
                    </div>
                    <div className="finder-preview-img-box">
                      <img
                        key={finderPreview.image}
                        src={finderPreview.image}
                        alt={`${finderPreview.brand} ${finderPreview.model}`}
                        className="finder-preview-img"
                      />
                    </div>
                  </div>

                  {/* Right: Select Brand & Select Model Dropdowns + FIND PRODUCTS CTA */}
                  <div className="finder-controls-panel">
                    <div className="finder-controls-header">
                      <p className="eyebrow" style={{ marginBottom: 0 }}>
                        VEHICLE FITMENT FINDER
                      </p>
                      <h2 className="section-title">Shop By Bike</h2>
                      <p className="section-subtitle">
                        Select your motorcycle brand and model to view compatible parts and accessories.
                      </p>
                    </div>

                    <form className="finder-form-stack" onSubmit={submitFinder}>
                      <div className="finder-field">
                        <label htmlFor="finder-company">Select Brand</label>
                        <select
                          id="finder-company"
                          className="finder-select"
                          value={finder.company}
                          onChange={(e) => updateFinder('company', e.target.value)}
                          required
                        >
                          <option value="">Select Brand</option>
                          {bikeCompanies.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="finder-field">
                        <label htmlFor="finder-model">Select Model</label>
                        <select
                          id="finder-model"
                          className="finder-select"
                          value={finder.model}
                          onChange={(e) => updateFinder('model', e.target.value)}
                          disabled={!finder.company}
                          required
                        >
                          <option value="">
                            {finder.company ? 'Select Model' : 'Select a brand first'}
                          </option>
                          {(selectedFinderCompany?.models || []).map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="finder-field">
                        <label htmlFor="finder-year">Year (Optional)</label>
                        <select
                          id="finder-year"
                          className="finder-select"
                          value={finder.year}
                          onChange={(e) => updateFinder('year', e.target.value)}
                        >
                          <option value="">All Years</option>
                          {['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018'].map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        className="button button-primary finder-submit-btn"
                        type="submit"
                      >
                        FIND PRODUCTS <ArrowRight size={16} />
                      </button>

                      <p className="finder-helper-note">
                        <CheckCircle size={15} color="#142D4E" />
                        <span>
                          Direct compatibility lookup across all {bikeCompanies.length} motorcycle marques.
                        </span>
                      </p>
                    </form>
                  </div>
                </div>
              </section>

              {/* ── 6. Motorcycle Brand Cards (8 Popular Brands + View All Brands Toggle) ── */}
              <section className="mdc-section" id="brands">
                <div className="mdc-container">
                  <div className="brands-toolbar">
                    <div>
                      <p className="eyebrow">MOTORCYCLE MARQUES</p>
                      <h2 className="section-title">Shop By Motorcycle Brand</h2>
                    </div>

                    <div className="brand-search-box">
                      <Search
                        size={16}
                        style={{
                          position: 'absolute',
                          left: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#64748B',
                          pointerEvents: 'none',
                        }}
                      />
                      <input
                        type="text"
                        className="brand-search-input"
                        placeholder="Search motorcycle brands..."
                        value={searchBrandQuery}
                        onChange={(e) => setSearchBrandQuery(e.target.value)}
                        aria-label="Filter motorcycle brands"
                      />
                    </div>
                  </div>

                  <div className="marque-grid">
                    {filteredBrands.map((b) => (
                      <div
                        key={b.id}
                        role="button"
                        tabIndex={0}
                        className={`marque-card ${finder.company === b.name ? 'is-selected' : ''}`}
                        onClick={() => navigate(`/bikes/${b.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            navigate(`/bikes/${b.id}`)
                          }
                        }}
                      >
                        <div className="marque-card-image-wrap">
                          <img
                            src={b.image}
                            alt={`${b.name} ${b.featuredModel}`}
                            className="marque-card-image"
                            loading="lazy"
                          />
                        </div>
                        <div className="marque-card-content">
                          <h3 className="marque-card-name">{b.name}</h3>
                          <span className="marque-card-count">
                            {b.featuredModel} &bull; {b.models.length} Models
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!searchBrandQuery.trim() && (
                    <div className="brands-toggle-row">
                      <button
                        type="button"
                        className="button button-navy brands-view-all-btn"
                        onClick={() => setShowAllBrands((prev) => !prev)}
                      >
                        {showAllBrands
                          ? 'SHOW POPULAR BRANDS (8)'
                          : `VIEW ALL BRANDS (${bikeCompanies.length})`}
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* ── 7. Shop By Category ── */}
              <section className="mdc-section-grey" id="categories">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">SPARES &amp; UPGRADES</p>
                      <h2 className="section-title">Shop By Category</h2>
                    </div>
                    <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                      Explore motorcycle components organized by system for quick maintenance and upgrades.
                    </p>
                  </div>

                  <div className="category-grid">
                    {partCategories.map((cat) => (
                      <div
                        className="category-card"
                        key={cat.slug}
                        onClick={() => navigate(`/collections/${cat.slug}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            navigate(`/collections/${cat.slug}`)
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Shop ${cat.name}`}
                      >
                        <div className="category-card-img-wrap">
                          <img
                            src={cat.image}
                            alt={cat.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.onerror = null
                              e.currentTarget.src = '/motodc_racing.jpg'
                            }}
                          />
                        </div>
                        <div className="category-card-content">
                          <h3 className="category-card-title">{cat.name}</h3>
                          <p className="category-card-desc">{cat.desc}</p>
                          <span className="category-action-link">
                            Shop {cat.name} <ChevronRight size={15} />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* ── 8. Best Sellers & Filterable Catalog ── */}
              <section className="mdc-section" id="shop-parts">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">PITSHOP FAVORITES</p>
                      <h2 className="section-title">Best Sellers</h2>
                    </div>

                    <div className="filter-tabs-row">
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === null ? 'is-active' : ''}`}
                        onClick={clearCategory}
                      >
                        All Parts ({allProducts.length})
                      </button>
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === 'brake-pads' ? 'is-active' : ''}`}
                        onClick={() => applyCategory('brake-pads')}
                      >
                        Brake Pads
                      </button>
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === 'chain-sprocket' ? 'is-active' : ''}`}
                        onClick={() => applyCategory('chain-sprocket')}
                      >
                        Chain &amp; Sprocket
                      </button>
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === 'air-filters' ? 'is-active' : ''}`}
                        onClick={() => applyCategory('air-filters')}
                      >
                        Air Filters
                      </button>
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === 'lighting' ? 'is-active' : ''}`}
                        onClick={() => applyCategory('lighting')}
                      >
                        Lighting
                      </button>
                      <button
                        type="button"
                        className={`filter-tab-btn ${activeCategory === 'exhaust' ? 'is-active' : ''}`}
                        onClick={() => applyCategory('exhaust')}
                      >
                        Exhaust
                      </button>
                    </div>
                  </div>

                  {(activeCategory || searchQuery) && (
                    <div className="filter-banner" role="status">
                      {activeCategory && (
                        <span className="filter-pill">
                          {activeCategoryLabel}
                          <button
                            type="button"
                            onClick={clearCategory}
                            aria-label="Clear category filter"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      )}
                      {searchQuery && (
                        <span className="filter-pill">
                          &ldquo;{searchQuery}&rdquo;
                          <button
                            type="button"
                            onClick={clearSearch}
                            aria-label="Clear search"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      )}
                      <span
                        style={{
                          marginLeft: 'auto',
                          fontSize: '0.82rem',
                          color: '#334155',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                        }}
                      >
                        {catalog.length} {catalog.length === 1 ? 'part found' : 'parts found'}
                      </span>
                    </div>
                  )}

                  {catalogLoading && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
                        gap: '1.6rem',
                        marginBottom: '1.5rem',
                      }}
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          style={{
                            height: '360px',
                            background: '#F1F5F9',
                            borderRadius: '12px',
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {catalogError && (
                    <p className="catalog-status catalog-status-error" role="alert">
                      {catalogError}
                      {' '}<button type="button" className="btn btn-outline" onClick={() => setCatalogRetry((count) => count + 1)}>Try again</button>
                    </p>
                  )}

                  <div className="bike-grid">
                    {catalog.length === 0 ? !catalogLoading && !catalogError && (
                      <p className="catalog-status">
                        {allProducts.length === 0
                          ? <>Our online catalog is coming soon. <a href="https://wa.me/918667330747" target="_blank" rel="noreferrer">Ask the workshop about a part</a></>
                          : 'No parts match your current filter. Try clearing the search or choosing another category.'}
                      </p>
                    ) : (
                      catalog.map((product) => (
                        <ProductCard
                          key={product.id || product.name}
                          product={product}
                          isSaved={wishlist.includes(product.id)}
                          onSelect={setSelectedProduct}
                          onToggleWishlist={toggleWishlist}
                          onAddToCart={addToCart}
                          cartLoading={cartLoading}
                        />
                      ))
                    )}
                  </div>
                </div>
              </section>

              {/* ── 9. New Arrivals ── */}
              <section className="mdc-section-grey" id="new-arrivals">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">FRESH STOCK</p>
                      <h2 className="section-title">New Arrivals</h2>
                    </div>
                    <button
                      type="button"
                      className="section-link-btn"
                      onClick={() => navigate('/collections/all')}
                    >
                      <Sparkles size={15} />
                      Explore All Parts <ArrowRight size={14} />
                    </button>
                  </div>

                  {!catalogLoading && !catalogError && newArrivals.length === 0 && (
                    <p className="catalog-status">New arrivals will appear here when the workshop adds stock.</p>
                  )}
                  <div className="bike-grid">
                    {newArrivals.map((product) => (
                      <ProductCard
                        key={`new-${product.id || product.name}`}
                        product={product}
                        isSaved={wishlist.includes(product.id)}
                        onSelect={setSelectedProduct}
                        onToggleWishlist={toggleWishlist}
                        onAddToCart={addToCart}
                        cartLoading={cartLoading}
                        badgeOverride="New Arrival"
                        badgeRed
                      />
                    ))}
                  </div>
                </div>
              </section>

              {/* ── 10. Featured Offers (Authentic Store Perks & Collection Highlights) ── */}
              <section className="mdc-section" id="featured-offers">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">PITSHOP HIGHLIGHTS</p>
                      <h2 className="section-title">Featured Offers</h2>
                    </div>
                    <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                      Direct workshop value, transparent pricing, and curated hardware collections.
                    </p>
                  </div>

                  <div className="offers-grid">
                    <div className="offer-card theme-navy">
                      <div className="offer-card-body">
                        <div>
                          <span className="offer-pill">
                            <Truck size={13} /> SHIPPING BENEFIT
                          </span>
                          <h3 className="offer-title">
                            Free All-India Shipping Above ₹3,000
                          </h3>
                          <p className="offer-desc">
                            Order chain &amp; sprocket kits, exhaust upgrades, or multi-part service bundles and qualify for free nationwide delivery.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="button button-primary"
                          style={{ width: 'fit-content' }}
                          onClick={() => navigate('/collections/chain-sprocket')}
                        >
                          Shop Drivetrain Kits <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="offer-card theme-red">
                      <div className="offer-card-body">
                        <div>
                          <span className="offer-pill">
                            <Tag size={13} /> FEATURED COLLECTION
                          </span>
                          <h3 className="offer-title">
                            Performance Exhausts &amp; Air Intake
                          </h3>
                          <p className="offer-desc">
                            Explore slip-on exhaust canisters and high-flow washable air filters built for street and touring motorcycles.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="button button-secondary"
                          style={{ width: 'fit-content', borderColor: '#FFFFFF' }}
                          onClick={() => navigate('/collections/exhaust')}
                        >
                          Explore Exhausts <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="offer-card theme-light">
                      <div className="offer-card-body">
                        <div>
                          <span className="offer-pill">
                            <Wrench size={13} /> WORKSHOP SUPPORT
                          </span>
                          <h3 className="offer-title">
                            Complimentary Fitment Check
                          </h3>
                          <p className="offer-desc">
                            Unsure about compatibility for your bike model or year? Connect with our Coimbatore workshop team before you order.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="button button-navy"
                          style={{ width: 'fit-content' }}
                          onClick={() => {
                            setSelectedService('Compatibility Assistance')
                            setSupportOpen(true)
                          }}
                        >
                          Ask a Technician <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ── 11. Trending Motorcycle Accessories ── */}
              <section className="mdc-section-grey" id="trending-accessories">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">RIDER UPGRADES</p>
                      <h2 className="section-title">Trending Motorcycle Accessories</h2>
                    </div>

                    <div className="filter-tabs-row">
                      <button
                        type="button"
                        className="filter-tab-btn"
                        onClick={() => navigate('/collections/accessories')}
                      >
                        Mirrors &amp; Protection
                      </button>
                      <button
                        type="button"
                        className="filter-tab-btn"
                        onClick={() => navigate('/collections/lighting')}
                      >
                        LED Lighting
                      </button>
                      <button
                        type="button"
                        className="filter-tab-btn"
                        onClick={() => navigate('/collections/suspension')}
                      >
                        Suspension
                      </button>
                      <button
                        type="button"
                        className="section-link-btn"
                        onClick={() => navigate('/collections/accessories')}
                      >
                        <TrendingUp size={15} /> View All <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="bike-grid">
                    {trendingAccessories.map((product) => (
                      <ProductCard
                        key={`acc-${product.id || product.name}`}
                        product={product}
                        isSaved={wishlist.includes(product.id)}
                        onSelect={setSelectedProduct}
                        onToggleWishlist={toggleWishlist}
                        onAddToCart={addToCart}
                        cartLoading={cartLoading}
                      />
                    ))}
                  </div>
                </div>
              </section>

              {/* ── Moto DC Standards & Pitshop Services ── */}
              <section className="mdc-section" id="services">
                <div className="mdc-container">
                  <div className="section-heading-row">
                    <div>
                      <p className="eyebrow">PITSHOP SERVICES</p>
                      <h2 className="section-title">Expertise Beyond Parts</h2>
                    </div>
                    <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                      Fitment verification, workshop installation slots, and customer support from Moto DC.
                    </p>
                  </div>

                  <div className="standards-grid">
                    {STORE_SERVICES.map((service) => (
                      <div
                        key={service.id}
                        className="standard-card"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '1.25rem',
                        }}
                      >
                        <div>
                          <div className="standard-icon">{service.icon}</div>
                          <h4>{service.title}</h4>
                          <p>{service.desc}</p>
                        </div>
                        <button
                          type="button"
                          className="button button-secondary"
                          style={{ width: '100%' }}
                          onClick={() => {
                            setSelectedService(service.title)
                            setSupportOpen(true)
                          }}
                        >
                          Connect With Moto DC <ArrowRight size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* ── Workshop & Experience Center ── */}
              <section className="mdc-section-grey" id="store">
                <div className="store-banner-inner">
                  <div>
                    <p className="eyebrow">THE EXPERIENCE CENTER</p>
                    <h2 className="section-title">Visit the Moto DC Pitshop</h2>
                    <p className="section-subtitle" style={{ margin: '0.85rem 0 1.75rem' }}>
                      Inspect components in person, verify fitment with our workshop team, and book installation services at our Coimbatore center.
                    </p>
                    <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() =>
                          window.open(
                            'https://www.google.com/maps/search/?api=1&query=Oddanchatram%20Coimbatore%20Bypass%20Near%20Holy%20Cross%20School',
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                      >
                        Get Directions <ArrowRight size={15} />
                      </button>
                      <a href="tel:+918667330747" className="button button-navy">
                        <Phone size={15} /> Call Workshop
                      </a>
                    </div>
                  </div>

                  <div className="store-detail-box">
                    <p>
                      <strong
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.35rem',
                          color: '#142D4E',
                        }}
                      >
                        <MapPin size={16} color="#D62828" /> Workshop &amp; Experience Center
                      </strong>
                      Oddanchatram &mdash; Coimbatore Bypass
                      <br />
                      Near Holy Cross School, Tamil Nadu, 641001
                    </p>

                    <p>
                      <strong
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.35rem',
                          color: '#142D4E',
                        }}
                      >
                        <Clock size={16} color="#D62828" /> Operating Hours
                      </strong>
                      Monday &mdash; Saturday: 9:00 AM &mdash; 8:00 PM
                    </p>

                    <p>
                      <strong
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.35rem',
                          color: '#142D4E',
                        }}
                      >
                        <Phone size={16} color="#D62828" /> Hotline
                      </strong>
                      +91 86673 30747 / +91 93630 66614
                    </p>
                  </div>
                </div>
              </section>
            </main>
          }
        />
        <Route
          path="*"
          element={
            <main id="main-content" className="not-found-page" tabIndex="-1">
              <div className="not-found-inner">
                <p className="eyebrow">404 &bull; PAGE NOT FOUND</p>
                <h1>Page Not Found</h1>
                <p>The page or part link you requested does not exist on Moto DC.</p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.25rem' }}>
                  <Link to="/" className="button button-primary">Back to Home</Link>
                  <Link to="/collections/all" className="button button-secondary">Browse All Parts</Link>
                </div>
              </div>
            </main>
          }
        />
      </Routes>
      </React.Suspense>

      {/* ── 12. Professional Footer (Navy Blue #142D4E) ── */}
      <footer className="site-footer">
        <div className="footer-grid">
          <div>
            <div className="footer-wordmark">
              MOTO <span>DC</span>
            </div>
            <p className="footer-tagline">PRECISION FOR THE RIDE.</p>
            <p className="footer-about">
              Moto DC supplies motorcycle spare parts, braking hardware, lighting, and riding accessories engineered for daily commuting and long-distance touring across India.
            </p>
          </div>

          <div className="footer-col">
            <h5>Shop Categories</h5>
            <ul>
              <li><Link to="/collections/brake-pads">Brake Pads</Link></li>
              <li><Link to="/collections/air-filters">Air Filters</Link></li>
              <li><Link to="/collections/chain-sprocket">Chain &amp; Sprocket</Link></li>
              <li><Link to="/collections/exhaust">Exhaust Systems</Link></li>
              <li><Link to="/collections/lighting">LED Lighting</Link></li>
              <li><Link to="/collections/accessories">Accessories</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Popular Marques</h5>
            <ul>
              <li><Link to="/bikes/royal-enfield">Royal Enfield Parts</Link></li>
              <li><Link to="/bikes/yamaha">Yamaha Parts</Link></li>
              <li><Link to="/bikes/ktm">KTM Parts</Link></li>
              <li><Link to="/bikes/honda">Honda Parts</Link></li>
              <li><Link to="/bikes/kawasaki">Kawasaki Parts</Link></li>
              <li><Link to="/bikes/bmw-motorrad">BMW Motorrad Parts</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Customer Support</h5>
            <ul>
              <li><a href="tel:+918667330747">+91 86673 30747</a></li>
              <li><a href="tel:+919363066614">+91 93630 66614</a></li>
              <li>
                <a
                  href="https://wa.me/918667330747"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#FCA5A5', fontWeight: 700 }}
                >
                  WhatsApp Pitshop Support
                </a>
              </li>
              <li><a href="mailto:support@motodc.co">support@motodc.co</a></li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedService('Parts Consultation')
                    setSupportOpen(true)
                  }}
                >
                  Request Parts Consultation
                </button>
              </li>
              <li><span>Coimbatore Bypass, Tamil Nadu</span></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} MOTO DC. All rights reserved.</span>
          <div className="footer-payments">
            <span className="footer-pay-badge">CASH ON DELIVERY</span>
          </div>
        </div>
      </footer>

      {/* ── Toast Notification ── */}
      {toast && (
        <div className="toast" role="status" aria-live="polite" aria-atomic="true">
          <Award size={16} color="#FCA5A5" />
          <span>{toast}</span>
        </div>
      )}

      {/* ── Support & Service Modal ── */}
      {supportOpen && (
        <div className="auth-overlay" onClick={() => setSupportOpen(false)}>
          <section
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '540px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  MOTO DC PITSHOP
                </p>
                <h3 style={{ margin: '0.3rem 0 0', fontSize: '1.4rem', color: '#142D4E' }}>
                  Request {selectedService}
                </h3>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setSupportOpen(false)}
                aria-label="Close consultation modal"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSupportSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
            >
              <div>
                <label
                  style={{
                    fontSize: '0.76rem',
                    color: '#142D4E',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '0.35rem',
                    display: 'block',
                  }}
                >
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={supportForm.name}
                  onChange={(e) =>
                    setSupportForm({ ...supportForm, name: e.target.value })
                  }
                  style={{
                    width: '100%',
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    padding: '0.8rem',
                    borderRadius: '6px',
                    color: '#142D4E',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '1rem',
                }}
              >
                <div>
                  <label
                    style={{
                      fontSize: '0.76rem',
                      color: '#142D4E',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      marginBottom: '0.35rem',
                      display: 'block',
                    }}
                  >
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={supportForm.phone}
                    onChange={(e) =>
                      setSupportForm({ ...supportForm, phone: e.target.value })
                    }
                    style={{
                      width: '100%',
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      padding: '0.8rem',
                      borderRadius: '6px',
                      color: '#142D4E',
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      fontSize: '0.76rem',
                      color: '#142D4E',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      marginBottom: '0.35rem',
                      display: 'block',
                    }}
                  >
                    Motorcycle Model
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Duke 390 / Classic 350"
                    value={supportForm.bike}
                    onChange={(e) =>
                      setSupportForm({ ...supportForm, bike: e.target.value })
                    }
                    style={{
                      width: '100%',
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      padding: '0.8rem',
                      borderRadius: '6px',
                      color: '#142D4E',
                    }}
                  />
                </div>
              </div>

              <div>
                <label
                  style={{
                    fontSize: '0.76rem',
                    color: '#142D4E',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '0.35rem',
                    display: 'block',
                  }}
                >
                  Details / Questions
                </label>
                <textarea
                  rows="3"
                  placeholder="Share part requirements or fitment questions..."
                  value={supportForm.message}
                  onChange={(e) =>
                    setSupportForm({ ...supportForm, message: e.target.value })
                  }
                  style={{
                    width: '100%',
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    padding: '0.8rem',
                    borderRadius: '6px',
                    color: '#142D4E',
                  }}
                />
              </div>

              <button type="submit" className="button button-primary" style={{ width: '100%' }}>
                Submit Consultation Request <ArrowRight size={15} />
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ── Product Detail & Variant Picker Modal + Verified Reviews ── */}
      {selectedProduct && (
        <ProductOptionModal
          product={selectedProduct}
          selectedBike={savedBike}
          loading={cartLoading}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onBuyNow={handleBuyNow}
        >
          {/* Verified Customer Reviews */}
          <div className="product-reviews-section">
            <div className="product-reviews-header">
              <div>
                <p className="eyebrow">CUSTOMER FEEDBACK</p>
                <h3 style={{ fontSize: '1.15rem', margin: '0.2rem 0 0', color: '#142D4E' }}>
                  Verified Reviews ({productReviews.length})
                </h3>
              </div>
              {productReviews.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', gap: '2px' }}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={
                          i <
                          Math.round(
                            productReviews.reduce((sum, r) => sum + r.rating, 0) /
                              productReviews.length
                          )
                            ? '#D62828'
                            : 'none'
                        }
                        color="#D62828"
                      />
                    ))}
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.85rem',
                      color: '#142D4E',
                      fontWeight: 700,
                    }}
                  >
                    {(
                      productReviews.reduce((sum, r) => sum + r.rating, 0) /
                      productReviews.length
                    ).toFixed(1)}{' '}
                    / 5
                  </span>
                </div>
              )}
            </div>

            {account ? (
              <form className="review-form-card" onSubmit={submitReview}>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', color: '#142D4E' }}>
                  Submit Verified Review
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.85rem', color: '#334155' }}>Rating:</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        style={{ background: 'none', border: 'none', padding: 0 }}
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} star`}
                      >
                        <Star
                          size={18}
                          fill={reviewRating >= star ? '#D62828' : 'none'}
                          color="#D62828"
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  className="review-textarea"
                  placeholder="Share your experience with this part..."
                  value={reviewBody}
                  onChange={(e) => setReviewBody(e.target.value)}
                  maxLength={1000}
                />
                {reviewError && (
                  <p style={{ margin: '0 0 0.75rem', color: '#D62828', fontSize: '0.82rem' }} role="alert">
                    {reviewError}
                  </p>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={reviewSubmitting}
                  >
                    {reviewSubmitting ? 'Publishing...' : 'Publish Review'}
                  </button>
                </div>
              </form>
            ) : (
              <p style={{ fontSize: '0.86rem', color: '#334155', marginBottom: '1.25rem' }}>
                <button
                  type="button"
                  style={{
                    color: '#D62828',
                    background: 'none',
                    border: 'none',
                    fontWeight: 700,
                    textDecoration: 'underline',
                    padding: 0,
                  }}
                  onClick={() => openAuth('login')}
                >
                  Sign in
                </button>{' '}
                to leave a verified review for products you have purchased.
              </p>
            )}

            {reviewsLoading ? (
              <p className="catalog-status">Loading reviews...</p>
            ) : productReviews.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#64748B', fontSize: '0.88rem', padding: '1rem 0' }}>
                No verified customer reviews yet for this part.
              </p>
            ) : (
              <div>
                {productReviews.map((rev) => (
                  <div className="review-card" key={rev.id}>
                    <div className="review-card-head">
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span className="review-author-name">
                          {rev.user?.name || rev.user?.email || 'Verified Rider'}
                        </span>
                        <span className="verified-badge">✓ Verified Owner</span>
                      </div>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          color: '#64748B',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '2px', margin: '0.4rem 0' }}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={12}
                          fill={i < rev.rating ? '#D62828' : 'none'}
                          color="#D62828"
                        />
                      ))}
                    </div>
                    {rev.body && <p className="review-card-body">{rev.body}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </ProductOptionModal>
      )}

      {/* ── Auth Overlay ── */}
      {authOpen && (
        <div className="auth-overlay" onClick={() => setAuthOpen(false)}>
          <section
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Moto DC Account"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '470px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.15rem',
              }}
            >
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  MOTO DC ACCOUNT
                </p>
                <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.45rem', color: '#142D4E' }}>
                  {authMode === 'forgot'
                    ? authStep === 'reset'
                      ? 'Set New Password'
                      : 'Recover Account'
                    : authStep === 'otp'
                      ? 'Verify Code'
                      : authMode === 'signup'
                        ? 'Create Rider Account'
                        : 'Rider Sign In'}
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setAuthOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {authMode === 'forgot' ? (
              authStep === 'reset' ? (
                <form onSubmit={submitPasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <p style={{ color: '#334155', fontSize: '0.86rem', margin: 0 }}>
                    Enter the 6-digit code sent to <strong>{email}</strong> and your new password.
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength="6"
                    pattern="[0-9]{6}"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit recovery code"
                    required
                    style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.8rem', borderRadius: '6px', color: '#142D4E' }}
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8+ chars, upper, lower, number)"
                    aria-label="New password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.8rem', borderRadius: '6px', color: '#142D4E' }}
                  />
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    aria-label="Confirm new password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.8rem', borderRadius: '6px', color: '#142D4E' }}
                  />
                  <button className="button button-primary" type="submit" disabled={authLoading}>
                    {authLoading ? 'Updating...' : 'Reset Password'} <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    style={{ color: '#142D4E', background: 'none', border: 'none', textDecoration: 'underline', fontSize: '0.82rem' }}
                    onClick={submitForgotRequest}
                  >
                    Resend recovery code
                  </button>
                </form>
              ) : (
                <form onSubmit={submitForgotRequest} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <p style={{ color: '#334155', fontSize: '0.86rem', margin: 0 }}>
                    Enter your registered email address and we will send a password recovery code.
                  </p>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rider@motodc.in"
                    autoComplete="email"
                    required
                    style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.8rem', borderRadius: '6px', color: '#142D4E' }}
                  />
                  <button className="button button-primary" type="submit" disabled={authLoading}>
                    {authLoading ? 'Sending...' : 'Send Recovery Code'} <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    style={{ color: '#142D4E', background: 'none', border: 'none', textDecoration: 'underline', fontSize: '0.82rem' }}
                    onClick={() => openAuth('login')}
                  >
                    Back to Sign In
                  </button>
                </form>
              )
            ) : authStep === 'identifier' ? (
              <>
                {authMode === 'login' && <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
                  {[
                    { id: 'password', label: 'Password', disabled: false },
                    { id: 'email', label: 'Email OTP', disabled: false },
                    { id: 'phone', label: 'Phone OTP', disabled: !otpCapabilities.sms },
                  ].filter((tab) => !tab.disabled).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      disabled={tab.disabled}
                      title={tab.disabled ? 'SMS OTP delivery is not configured' : undefined}
                      style={{
                        flex: 1,
                        padding: '0.55rem 0.4rem',
                        borderRadius: '6px',
                        border: '1px solid #CBD5E1',
                        background: authMethod === tab.id ? '#142D4E' : '#F1F5F9',
                        color: authMethod === tab.id ? '#FFFFFF' : '#142D4E',
                        opacity: tab.disabled ? 0.5 : 1,
                        cursor: tab.disabled ? 'not-allowed' : 'pointer',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        fontSize: '0.72rem',
                        letterSpacing: '0.06em',
                      }}
                      onClick={() => {
                        if (tab.disabled) return
                        setAuthMethod(tab.id)
                        setAuthError('')
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>}
                {authMode === 'signup' && (
                  <p style={{ fontSize: '0.86rem', color: '#475569', margin: '0 0 1rem' }}>
                    We’ll send a six-digit code to verify your email before creating your account.
                  </p>
                )}

                {authMethod === 'password' ? (
                  <form onSubmit={submitPasswordAuth} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    {authMode === 'signup' && (
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Full Name"
                        autoComplete="name"
                        required
                        style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                      />
                    )}
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rider@motodc.in"
                      autoComplete="email"
                      required
                      style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={authMode === 'signup' ? 'Password (8+ chars, upper, lower, number)' : 'Password'}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      aria-label="Password"
                      minLength={authMode === 'signup' ? 8 : undefined}
                      maxLength={128}
                      required
                      style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                    />
                    {authMode === 'signup' && (
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        aria-label="Confirm password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                        required
                        style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                      />
                    )}
                    <button className="button button-primary" type="submit" disabled={authLoading}>
                      {authLoading ? 'Please wait...' : authMode === 'signup' ? 'Send verification code' : 'Sign In'} <ArrowRight size={15} />
                    </button>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        style={{ alignSelf: 'flex-end', color: '#334155', background: 'none', border: 'none', fontSize: '0.8rem', textDecoration: 'underline', padding: 0 }}
                        onClick={() => openAuth('forgot')}
                      >
                        Forgot password?
                      </button>
                    )}
                  </form>
                ) : (
                  <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {authMethod === 'email' ? (
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="rider@motodc.in"
                        autoComplete="email"
                        required
                        style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                      />
                    ) : (
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        autoComplete="tel"
                        required
                        style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', padding: '0.85rem', borderRadius: '6px', color: '#142D4E' }}
                      />
                    )}
                    <button className="button button-primary" type="submit" disabled={authLoading}>
                      {authLoading ? 'Sending...' : authError ? 'Retry Send Code' : `Send Code via ${authMethod === 'email' ? 'Email' : 'Phone'}`} <ArrowRight size={15} />
                    </button>
                  </form>
                )}

                <p style={{ textAlign: 'center', fontSize: '0.84rem', color: '#334155', marginTop: '1.15rem' }}>
                  {authMode === 'login' ? 'New to Moto DC?' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    style={{ color: '#D62828', background: 'none', border: 'none', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
                    onClick={() => {
                      openAuth(authMode === 'login' ? 'signup' : 'login')
                      setAuthError('')
                    }}
                  >
                    {authMode === 'login' ? 'Create Account' : 'Sign In'}
                  </button>
                </p>
              </>
            ) : (
              <>
                {otpSent ? (
                  <p style={{ color: '#0F766E', background: '#F0FDFA', border: '1px solid #99F6E4', padding: '0.65rem 0.85rem', borderRadius: '6px', fontSize: '0.86rem', margin: '0 0 1rem', fontWeight: 600 }}>
                    Code sent to <strong>{otpTarget || (authMethod === 'email' ? email : phone)}</strong>.
                  </p>
                ) : (
                  <p style={{ color: '#334155', fontSize: '0.86rem', margin: '0 0 1rem' }}>
                    Verify code for <strong>{otpTarget || (authMethod === 'email' ? email : phone)}</strong>.
                  </p>
                )}
                <form onSubmit={verifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength="6"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    autoComplete="one-time-code"
                    required
                    style={{
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      padding: '0.85rem',
                      borderRadius: '6px',
                      color: '#142D4E',
                      textAlign: 'center',
                      fontSize: '1.3rem',
                      letterSpacing: '0.3em',
                    }}
                  />
                  <button className="button button-primary" type="submit" disabled={authLoading}>
                    {authLoading ? 'Verifying...' : authMode === 'signup' ? 'Verify & Create Account' : 'Verify & Sign In'} <ArrowRight size={15} />
                  </button>
                </form>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={authLoading}
                    style={{ color: '#142D4E', background: 'none', border: 'none', fontSize: '0.8rem', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
                    onClick={authMode === 'signup' ? submitPasswordAuth : requestOtp}
                  >
                    {otpSent ? 'Resend verification code' : 'Retry sending code'}
                  </button>
                  <button
                    type="button"
                    style={{ color: '#334155', background: 'none', border: 'none', fontSize: '0.8rem', textDecoration: 'underline', padding: 0 }}
                    onClick={() => {
                      setAuthStep('identifier')
                      setOtp('')
                      setOtpSent(false)
                      setOtpTarget('')
                      setAuthError('')
                    }}
                  >
                    {authMode === 'signup' ? 'Edit account details' : 'Change method / use password'}
                  </button>
                </div>
              </>
            )}
            {authError && (
              <p style={{ color: '#D62828', fontSize: '0.85rem', marginTop: '1rem', textAlign: 'center' }} role="alert">
                {authError}
              </p>
            )}
          </section>
        </div>
      )}

      {/* ── Cart Drawer ── */}
      {cartOpen && (
        <div className="cart-overlay" onClick={() => setCartOpen(false)}>
          <aside
            className="cart-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            style={{
              width: 'min(460px, 95vw)',
              height: '100%',
              background: '#FFFFFF',
              borderLeft: '1px solid #E2E8F0',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              color: '#142D4E',
              position: 'absolute',
              right: 0,
              top: 0,
              bottom: 0,
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
                borderBottom: '1px solid #E2E8F0',
                paddingBottom: '1rem',
              }}
            >
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  YOUR GARAGE CART
                </p>
                <h2
                  style={{
                    margin: '0.25rem 0 0',
                    fontSize: '1.35rem',
                    color: '#142D4E',
                    fontFamily: 'var(--font-heading)',
                  }}
                >
                  Shopping Cart <span>({cart.length})</span>
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                <X size={20} />
              </button>
            </div>

            {cartLoading && <p className="catalog-status">Updating cart...</p>}

            {confirmedOrder ? (
              <div style={{ textAlign: 'center', margin: 'auto 0', padding: '2rem 1rem' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: 'rgba(21, 128, 61, 0.12)',
                    color: '#15803d',
                    display: 'grid',
                    placeItems: 'center',
                    margin: '0 auto 1.25rem',
                    fontSize: '1.8rem',
                    fontWeight: 'bold',
                  }}
                >
                  ✓
                </div>
                <h3 style={{ fontSize: '1.35rem', margin: '0 0 0.5rem', color: '#142D4E' }}>
                  Order Confirmed
                </h3>
                <p style={{ color: '#334155', fontSize: '0.88rem', margin: '0 0 1.25rem' }}>
                  Order <strong>{confirmedOrder.number}</strong> has been received.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <button
                    type="button"
                    className="button button-navy"
                    onClick={() => {
                      const num = confirmedOrder.number
                      setCartOpen(false)
                      setConfirmedOrder(null)
                      navigate(`/orders/track?order=${encodeURIComponent(num)}`)
                    }}
                  >
                    Track Order {confirmedOrder.number}
                  </button>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => {
                      setCartOpen(false)
                      setConfirmedOrder(null)
                    }}
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div style={{ textAlign: 'center', margin: 'auto 0', color: '#334155' }}>
                <ShoppingBag
                  size={44}
                  style={{ opacity: 0.3, margin: '0 auto 1rem', display: 'block', color: '#142D4E' }}
                />
                <p style={{ fontSize: '1rem', margin: '0 0 1.1rem', color: '#142D4E', fontWeight: 700 }}>
                  Your cart is empty.
                </p>
                <button
                  type="button"
                  className="button button-navy"
                  onClick={() => {
                    setCartOpen(false)
                    scrollTo('shop-parts')
                  }}
                >
                  Browse Parts
                </button>
              </div>
            ) : (
              <>
                <div style={{ minHeight: '8rem', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {Object.values(
                    cart.reduce((acc, item) => {
                      const key = item.cartKey || `${item.id}::${item.variantId || ''}`
                      if (!acc[key]) {
                        acc[key] = { product: item, key, qty: 0 }
                      }
                      acc[key].qty += 1
                      return acc
                    }, {})
                  ).map(({ product, key, qty }) => (
                    <div
                      key={key || product.id || product.name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.85rem',
                        padding: '0.9rem',
                        background: '#F1F5F9',
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                      }}
                    >
                      <img
                        src={product.image}
                        alt=""
                        style={{
                          width: '58px',
                          height: '58px',
                          objectFit: 'contain',
                          borderRadius: '6px',
                          background: '#FFFFFF',
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            margin: '0 0 0.2rem',
                            fontSize: '0.68rem',
                            color: '#D62828',
                            textTransform: 'uppercase',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 700,
                          }}
                        >
                          {product.brand}
                        </p>
                        <h4 style={{ margin: '0 0 0.25rem', fontSize: '0.9rem', color: '#142D4E' }}>
                          {product.name}
                        </h4>
                        {product.variantLabel && (
                          <p style={{ margin: '0 0 0.3rem', fontSize: '0.76rem', color: '#475569', fontWeight: 700 }}>
                            {product.variantOptionName || 'Option'}: {product.variantLabel}
                          </p>
                        )}
                        <strong style={{ color: '#142D4E', fontFamily: 'var(--font-mono)' }}>
                          ₹{(getNumericPrice(product) * qty).toLocaleString('en-IN')}
                        </strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.45rem' }}>
                          <button
                            type="button"
                            disabled={cartLoading}
                            onClick={() => updateCartQuantity(product, -1)}
                            aria-label={`Decrease quantity for ${product.name}`}
                            style={{ width: 26, height: 26, borderRadius: 4, border: '1px solid #CBD5E1', background: '#fff', color: '#142D4E', fontWeight: 700 }}
                          >
                            -
                          </button>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', fontWeight: 700, minWidth: 20, textAlign: 'center' }}>
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={cartLoading}
                            onClick={() => updateCartQuantity(product, 1)}
                            aria-label={`Increase quantity for ${product.name}`}
                            style={{ width: 26, height: 26, borderRadius: 4, border: '1px solid #CBD5E1', background: '#fff', color: '#142D4E', fontWeight: 700 }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        disabled={cartLoading}
                        onClick={() => removeFromCart(product)}
                        aria-label={`Remove ${product.name}`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem', marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.92rem' }}>
                    <span style={{ fontWeight: 700, color: '#334155' }}>Items Subtotal</span>
                    <strong style={{ fontSize: '1.05rem', color: '#142D4E', fontFamily: 'var(--font-mono)' }}>
                      ₹{cart.reduce((sum, item) => sum + getNumericPrice(item), 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  {account && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#142D4E', textTransform: 'uppercase' }}>Delivery Address</span>
                        <button
                          type="button"
                          onClick={() => setNewAddressOpen((v) => !v)}
                          style={{ background: 'none', border: 'none', color: '#D62828', fontSize: '0.76rem', fontWeight: 700, padding: 0 }}
                        >
                          {newAddressOpen ? 'Cancel' : '+ Add Address'}
                        </button>
                      </div>
                      {newAddressOpen ? (
                        <form onSubmit={saveNewAddress} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', background: '#F8FAFC', padding: '0.65rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                          <input placeholder="Recipient Name" value={addressDraft.name} onChange={(e) => setAddressDraft({ ...addressDraft, name: e.target.value })} required style={{ gridColumn: '1 / -1', padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <input placeholder="Phone" type="tel" pattern="(?:[+]91)?[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" value={addressDraft.phone} onChange={(e) => setAddressDraft({ ...addressDraft, phone: e.target.value })} required style={{ gridColumn: '1 / -1', padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <input placeholder="Street / Door No." value={addressDraft.line1} onChange={(e) => setAddressDraft({ ...addressDraft, line1: e.target.value })} required style={{ gridColumn: '1 / -1', padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <input placeholder="City" value={addressDraft.city} onChange={(e) => setAddressDraft({ ...addressDraft, city: e.target.value })} required style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <input placeholder="State" value={addressDraft.state} onChange={(e) => setAddressDraft({ ...addressDraft, state: e.target.value })} required style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <input placeholder="PIN (6 digits)" pattern="[1-9][0-9]{5}" inputMode="numeric" value={addressDraft.postalCode} onChange={(e) => setAddressDraft({ ...addressDraft, postalCode: e.target.value })} required style={{ gridColumn: '1 / -1', padding: '0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                          <button type="submit" className="button button-navy" style={{ gridColumn: '1 / -1', padding: '0.5rem', fontSize: '0.8rem' }}>Save Delivery Address</button>
                        </form>
                      ) : addressesList.length > 0 ? (
                        <select
                          value={selectedAddressId}
                          onChange={(e) => setSelectedAddressId(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#142D4E', fontSize: '0.82rem' }}
                        >
                          {addressesList.map((addr) => (
                            <option key={addr.id} value={addr.id}>
                              {addr.label || addr.name || 'Saved'} — {addr.line1}, {addr.city} ({addr.postalCode})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>No saved address yet. Click &quot;+ Add Address&quot; above.</p>
                      )}
                      <input
                        type="text"
                        placeholder="Promo / Coupon code (optional)"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#142D4E', fontSize: '0.82rem' }}
                      />
                    </>
                  )}
                  <button
                    type="button"
                    className="button button-primary"
                    style={{ width: '100%' }}
                    onClick={checkout}
                    disabled={cartLoading}
                  >
                    {account ? 'Proceed to Checkout' : 'Sign In & Checkout'} <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* ── Payment Modal ── */}
      {paymentOpen && (
        <div
          className="payment-overlay"
          onClick={() => !paymentLoading && setPaymentOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <section
            className="payment-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '2.2rem',
              maxWidth: '500px',
              width: '100%',
              color: '#142D4E',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  SECURE CHECKOUT
                </p>
                <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.4rem', color: '#142D4E' }}>
                  {paymentOpen.quote ? 'Review your order' : 'Select Payment Method'}
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setPaymentOpen(false)}
                disabled={paymentLoading}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="checkout-summary"
              style={{
                background: '#F1F5F9',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '1rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '0.7rem',
                    color: '#334155',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                  }}
                >
                  {paymentOpen.quote ? 'Delivery to' : 'Order reference'}
                </span>
                <strong style={{ display: 'block', fontSize: '1rem', color: '#142D4E', fontFamily: 'var(--font-mono)' }}>
                  {paymentOpen.quote ? paymentOpen.destination : paymentOpen.number}
                </strong>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span
                  style={{
                    fontSize: '0.7rem',
                    color: '#334155',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                  }}
                >
                  Total Amount
                </span>
                <strong style={{ display: 'block', fontSize: '1.25rem', color: '#142D4E', fontFamily: 'var(--font-mono)' }}>
                  ₹{Number(paymentOpen.total || 0).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            {paymentOpen.quote && (
              <div className="checkout-breakdown">
                {paymentOpen.lines.map((line) => (
                  <div key={line.id}><span>{line.name} × {line.quantity}</span><strong>{formatRupees(line.amount)}</strong></div>
                ))}
                {paymentOpen.discount > 0 && <div><span>Discount</span><strong>−{formatRupees(paymentOpen.discount)}</strong></div>}
                <div><span>Tax</span><strong>{formatRupees(paymentOpen.tax)}</strong></div>
                <div><span>Delivery</span><strong>{paymentOpen.shipping ? formatRupees(paymentOpen.shipping) : 'Free'}</strong></div>
              </div>
            )}
            <div
              className="payment-method-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: paymentConfig.razorpayEnabled && paymentConfig.codEnabled && !paymentOpen.onlineStarted ? '1fr 1fr' : '1fr',
                gap: '0.85rem',
                marginBottom: '1rem',
              }}
            >
              {[
                {
                  id: 'RAZORPAY',
                  label: 'Razorpay Online',
                  icon: <CreditCard size={18} />,
                },
                { id: 'COD', label: 'Cash on Delivery', icon: <Banknote size={18} /> },
              ].filter((m) => m.id === 'COD' ? paymentConfig.codEnabled && !paymentOpen.onlineStarted && !paymentOpen.payment?.providerOrderId : paymentConfig.razorpayEnabled).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    padding: '0.85rem',
                    background: paymentMethod === m.id ? '#142D4E' : '#F1F5F9',
                    border: `1.5px solid ${paymentMethod === m.id ? '#142D4E' : '#CBD5E1'}`,
                    borderRadius: '8px',
                    color: paymentMethod === m.id ? '#FFFFFF' : '#142D4E',
                    textAlign: 'left',
                    transition: 'all 0.2s ease',
                  }}
                  onClick={() => {
                    setPaymentMethod(m.id)
                    setPaymentError('')
                  }}
                >
                  <span>{m.icon}</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{m.label}</span>
                </button>
              ))}
            </div>

            {paymentError && (
              <p style={{ color: '#D62828', fontSize: '0.82rem', margin: '0 0 1rem', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '0.6rem 0.75rem' }} role="alert">
                {paymentError}
              </p>
            )}

            <button
              type="button"
              className="button button-primary"
              style={{ width: '100%' }}
              onClick={confirmPayment}
              disabled={paymentLoading}
            >
              {paymentLoading
                ? 'Processing...'
                : paymentMethod === 'COD'
                  ? `Confirm COD Order (₹${Number(paymentOpen.total || 0).toLocaleString('en-IN')})`
                  : `Pay via Razorpay (₹${Number(paymentOpen.total || 0).toLocaleString('en-IN')})`}{' '}
              <ArrowRight size={15} />
            </button>
          </section>
        </div>
      )}

      {/* ── Floating WhatsApp Pitshop Support Button ── */}
      <a
        href="https://wa.me/918667330747?text=Hi%20Moto%20DC,%20I%20need%20assistance%20with%20motorcycle%20parts%20and%20fitment."
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-float"
        aria-label="Chat on WhatsApp with Moto DC"
      >
        <MessageSquare size={18} />
        <span className="whatsapp-text">WhatsApp Support</span>
      </a>

      {/* ── Back to Top ── */}
      {showBackToTop && (
        <button
          type="button"
          className="back-to-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
        >
          ↑
        </button>
      )}
    </div>
  )
}

export default App
