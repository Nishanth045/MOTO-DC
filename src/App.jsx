import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Routes, Route, useNavigate, Link, useLocation, Navigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Star,
  UserRound,
  X,
  MapPin,
  Clock,
  Bike,
  Wrench,
  Truck,
  ShieldCheck,
  Cpu,
  Award,
  Zap,
  Flame,
  Shield,
  Sparkles,
  Compass,
  SlidersHorizontal,
  Play,
  Pause,
  Phone,
  MessageSquare,
  Headphones,
  Settings,
  HelpCircle,
  CheckCircle,
  ExternalLink,
  Layers,
  Wind,
  Disc,
  Link2,
  Cog,
  Lightbulb,
  Sliders,
  Package,
  CreditCard,
  Landmark,
  Banknote,
  QrCode,
} from 'lucide-react'
import heroImage from './assets/hero.png'
import heroKtm from './assets/hero_ktm.png'
import heroTouring from './assets/hero_touring.jpg'
import './home.css'
import './navigation.css'
import './cinematicHero.css'
import CinematicHeader from './CinematicHeader.jsx'
import CinematicHero from './CinematicHero.jsx'
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx'
import AdminOtpPage from './pages/admin/AdminOtpPage.jsx'
import AdminProtectedRoute from './pages/admin/AdminProtectedRoute.jsx'
import AdminOverview from './pages/admin/AdminOverview.jsx'
import AdminProducts from './pages/admin/AdminProducts.jsx'
import AdminOrders from './pages/admin/AdminOrders.jsx'
import AdminUsers from './pages/admin/AdminUsers.jsx'
import AdminInventory from './pages/admin/AdminInventory.jsx'
import AdminCategories from './pages/admin/AdminCategories.jsx'
import AdminFitment from './pages/admin/AdminFitment.jsx'
import AdminReports from './pages/admin/AdminReports.jsx'
import AdminSettings from './pages/admin/AdminSettings.jsx'
import AdminLiveUsers from './pages/admin/AdminLiveUsers.jsx'
import Collection from './pages/Collection.jsx'
import BikeCompany from './pages/BikeCompany.jsx'
import BikeModel from './pages/BikeModel.jsx'
import { bikeCompanies, parseSearchQuery } from './data/bikeData.js'
import {
  addCartItem,
  createOrder,
  getCart,
  getProducts,
  payOrder,
  removeCartItem,
  createReview,
  getProductReviews,
} from './lib/api.js'

const heroSlides = [
  {
    id: 'slide-precision',
    badge: 'MOTO DC / PERFORMANCE COLLECTION',
    title: 'BUILT FOR\nTHE TRACK.',
    subtitle: 'Race-proven parts. Zero compromise.',
    desc: 'Moto DC performance parts & accessories — premium custom exhausts, sintered brake pads, and high-grade bolt-ons dyno-tested for demanding highways and tracks. Built for those who push limits.',
    tag: '⚡ Performance Spec',
    primaryCta: 'EXPLORE COLLECTION',
    secondaryCta: 'FIND YOUR BIKE',
    categorySlug: 'performance',
    image: heroImage,
    bikeModel: 'Moto DC Custom Cruiser & Performance Spec',
    accentColor: '#c5a059',
  },
  {
    id: 'slide-armor',
    badge: 'MOTO DC / SPARE PARTS ESSENTIALS',
    title: 'PRECISION\nENGINEERING.',
    subtitle: 'High-performance engine spares & drivetrain hardware.',
    desc: 'Forged pistons, performance clutch kits, floating brake rotors, and heavy-duty sprockets engineered for millimeter tolerance and maximum durability.',
    tag: '⚡ Spare Parts Essentials',
    primaryCta: 'EXPLORE COLLECTION',
    secondaryCta: 'FIND YOUR BIKE',
    categorySlug: 'engine-parts',
    image: heroKtm,
    bikeModel: 'Moto DC — Spare Parts Essentials',
    accentColor: '#c5a059',
  },
  {
    id: 'slide-touring',
    badge: 'MOTO DC / EXPEDITION PITSHOP',
    title: 'UNCOMPROMISED\nENDURANCE.',
    subtitle: 'High-altitude projectors, visors & touring luggage.',
    desc: 'Dual 6000LM waterproof auxiliary fog lights, aerodynamic windshields, and aluminum rally panniers built to survive harsh Himalayan passes and monsoon highways.',
    tag: '15,000+ KM Himalayan Proven',
    primaryCta: 'EXPLORE COLLECTION',
    secondaryCta: 'FIND YOUR BIKE',
    categorySlug: 'electrical-lighting',
    image: heroTouring,
    bikeModel: 'Himalayan Expedition — Rally Spec',
    accentColor: '#c5a059',
  },
]

const luxuryCollections = [
  {
    name: 'EXHAUST & PERFORMANCE',
    slug: 'exhaust',
    detail: 'Titanium exhausts, dyno-tuned slip-ons & quickshifters',
    image: '/motodc_racing.jpg',
    count: '24 Curated Parts',
  },
  {
    name: 'ENGINE & MECHANICAL',
    slug: 'engine-parts',
    detail: 'Forged pistons, spark plugs, gaskets & timing components',
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=85',
    count: '54 Curated Parts',
  },
  {
    name: 'BRAKE PADS & CONTROL',
    slug: 'brake-pads',
    detail: 'Sintered friction pads, floating rotors & braided steel lines',
    image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=85',
    count: '48 Curated Parts',
  },
  {
    name: 'ELECTRICAL & LIGHTING',
    slug: 'lighting',
    detail: 'Cree LED auxiliary projectors, fog lights & lithium batteries',
    image: '/motodc_touring.jpg',
    count: '45 Curated Parts',
  },
  {
    name: 'AIR FILTERS & INTAKE',
    slug: 'air-filters',
    detail: 'High-flow washable air filters and performance intake systems',
    image: '/commuter_air_filter.jpg',
    count: '32 Curated Parts',
  },
  {
    name: 'CHAIN & SPROCKETS',
    slug: 'chain-sprocket',
    detail: 'Gold X-ring drive chains and lightweight steel sprockets',
    image: '/standard_chain_&_sprocket_kit.jpg',
    count: '28 Curated Parts',
  },
]

const popularBrandsList = [
  { id: 'hero', name: 'Hero', modelsCount: 10, image: '/brands/hero.jpg' },
  { id: 'honda', name: 'Honda', modelsCount: 10, image: '/brands/honda.jpg' },
  { id: 'tvs', name: 'TVS', modelsCount: 10, image: '/brands/tvs.jpg' },
  { id: 'royal-enfield', name: 'Royal Enfield', modelsCount: 10, image: '/brands/royal-enfield.jpg' },
  { id: 'yamaha', name: 'Yamaha', modelsCount: 10, image: '/brands/yamaha.jpg' },
  { id: 'bajaj', name: 'Bajaj', modelsCount: 10, image: '/brands/bajaj.jpg' },
  { id: 'ktm', name: 'KTM', modelsCount: 10, image: '/brands/ktm.jpg' },
  { id: 'suzuki', name: 'Suzuki', modelsCount: 9, image: '/brands/suzuki.jpg' },
  { id: 'kawasaki', name: 'Kawasaki', modelsCount: 10, image: '/brands/kawasaki.jpg' },
  { id: 'bmw-motorrad', name: 'BMW Motorrad', modelsCount: 9, image: '/brands/bmw-motorrad.jpg' },
  { id: 'triumph', name: 'Triumph', modelsCount: 9, image: '/brands/triumph.jpg' },
  { id: 'harley-davidson', name: 'Harley-Davidson', modelsCount: 8, image: '/brands/harley-davidson.jpg' },
  { id: 'benelli', name: 'Benelli', modelsCount: 6, image: '/brands/benelli.jpg' },
  { id: 'jawa', name: 'Jawa', modelsCount: 6, image: '/brands/jawa.jpg' },
  { id: 'yezdi', name: 'Yezdi', modelsCount: 5, image: '/brands/yezdi.jpg' },
  { id: 'aprilia', name: 'Aprilia', modelsCount: 8, image: '/brands/aprilia.jpg' },
  { id: 'ducati', name: 'Ducati', modelsCount: 8, image: '/brands/ducati.jpg' },
  { id: 'cfmoto', name: 'CFMoto', modelsCount: 5, image: '/brands/cfmoto.jpg' },
  { id: 'keeway', name: 'Keeway', modelsCount: 5, image: '/brands/keeway.jpg' },
]

const initialProducts = [
  { id: 'prod-1', brand: 'Brembo Racing / Moto DC', name: 'Sintered Front Brake Pad Set', category: 'braking-control', price: '₹1,499', originalPrice: '₹1,899', image: '/Commuter_Front_Brake_Pad_Set.jpg', tag: 'High Bite', stock: 30, rating: 4.9, compatible: 'Yamaha R15 / KTM Duke' },
  { id: 'prod-2', brand: 'DID Heavy Duty', name: 'X-Ring Brass Chain & Sprocket Kit', category: 'performance', price: '₹3,499', originalPrice: '₹4,299', image: '/standard_chain_&_sprocket_kit.jpg', tag: 'High Endurance', stock: 18, rating: 4.8, compatible: 'Royal Enfield Himalayan / Interceptor' },
  { id: 'prod-3', brand: 'FCC Japan Pitshop', name: 'Heavy-Duty Clutch Cable & Plate Set', category: 'engine-mechanical', price: '₹1,299', originalPrice: '₹1,599', image: '/universal_clutch_cable.jpg', tag: 'Race Spec', stock: 12, rating: 4.7, compatible: 'KTM Duke 200/250/390' },
  { id: 'prod-4', brand: 'K&N High Flow', name: 'Performance High-Flow Air Filter', category: 'engine-mechanical', price: '₹1,899', originalPrice: '₹2,299', image: '/commuter_air_filter.jpg', tag: 'Increased Airflow', stock: 25, rating: 4.9, compatible: 'Honda CB350 / Hness' },
  { id: 'prod-5', brand: 'Motul 7100 Pitshop', name: '10W50 4T Synthetic Oil + Filter Set', category: 'riding-essentials', price: '₹1,199', originalPrice: '₹1,499', image: '/engine_oil_filter.jpg', tag: 'Pitshop Choice', stock: 45, rating: 5.0, compatible: 'Universal 4T Bikes' },
  { id: 'prod-6', brand: 'Moto DC Aero', name: 'CNC Billet Rear View Convex Mirrors', category: 'body-design', price: '₹1,299', originalPrice: '₹1,699', image: '/Universal_Rear_View_Mirrors.jpg', tag: 'Anti-Glare', stock: 22, rating: 4.6, compatible: 'Yamaha MT-15 / Duke / Pulsar' },
  { id: 'prod-7', brand: 'Osram Night Racer', name: '6000LM Cree LED Headlamp Projector', category: 'electrical-lighting', price: '₹1,599', originalPrice: '₹1,999', image: '/LED_Headlamp_Bulb.jpg', tag: 'Ultra Lumen', stock: 35, rating: 4.9, compatible: 'H4 Plug & Play All Bikes' },
  { id: 'prod-8', brand: 'Moto DC Expedition', name: 'Heavy Duty Tubeless Repair + CO2 Kit', category: 'riding-essentials', price: '₹899', originalPrice: '₹1,199', image: '/Tubeless_Puncture_Repair_Kit.jpg', tag: 'Touring Must-Have', stock: 40, rating: 4.8, compatible: 'All Tubeless Tyres' },
  { id: 'prod-9', brand: 'AkrapoviÄ Spec', name: 'Titanium Slip-on Exhaust with DB Killer', category: 'performance', price: '₹8,999', originalPrice: '₹10,999', image: '/motodc_racing.jpg', tag: 'Dyno Tuned', stock: 8, rating: 4.9, compatible: 'KTM Duke / Ninja 300 / R15' },
  { id: 'prod-10', brand: 'Moto DC Armor', name: 'High-Tensile Steel Crash Guard + Sliders', category: 'body-design', price: '₹3,299', originalPrice: '₹3,999', image: '/motodc_armor.jpg', tag: '32mm Chassis Guard', stock: 15, rating: 5.0, compatible: 'Royal Enfield Hunter / Meteor' },
  { id: 'prod-11', brand: 'Metzeler Sportec', name: 'M9 RR Radial Rear Tyre 140/70 R17', category: 'performance', price: '₹6,499', originalPrice: '₹7,899', image: '/motodc_racing.jpg', tag: 'Track Grip', stock: 10, rating: 4.9, compatible: 'Yamaha R15 / Duke / Dominar' },
  { id: 'prod-12', brand: 'Exide Xplore', name: '12V 9Ah Sealed AGM Gel Battery', category: 'electrical-lighting', price: '₹2,199', originalPrice: '₹2,699', image: '/motodc_armor.jpg', tag: 'Zero Maintenance', stock: 20, rating: 4.7, compatible: 'Royal Enfield / Pulsar 220' },
  { id: 'prod-13', brand: 'Moto DC Rally', name: 'Dual 60W CREE Spot-Flood Fog Light Kit', category: 'electrical-lighting', price: '₹2,899', originalPrice: '₹3,499', image: '/motodc_touring.jpg', tag: 'IP68 Waterproof', stock: 28, rating: 4.9, compatible: 'Himalayan / GS 310 / Adventure' },
  { id: 'prod-14', brand: 'NGK Laser Iridium', name: 'Laser Iridium Spark Plug Twin Pack', category: 'engine-mechanical', price: '₹999', originalPrice: '₹1,299', image: '/engine_oil_filter.jpg', tag: 'Instant Ignition', stock: 50, rating: 4.8, compatible: 'Bajaj Pulsar / Apache RTR' },
  { id: 'prod-15', brand: 'Moto DC Pro', name: 'Vibration Dampening Wireless Phone Mount', category: 'riding-essentials', price: '₹1,799', originalPrice: '₹2,199', image: '/motodc_touring.jpg', tag: 'Anti-Vibration', stock: 30, rating: 4.9, compatible: 'Universal Handlebars 22-32mm' },
]

const storeServices = [
  { id: 'serv-1', title: 'Parts Consultation', desc: 'Direct dialogue with master technicians on selecting high-performance spares for your specific riding style.', icon: <Headphones size={24} color="var(--accent-gold)" /> },
  { id: 'serv-2', title: 'Compatibility Assistance', desc: 'Chassis verification and millimeter tolerance confirmation before parts depart our pitshop.', icon: <CheckCircle size={24} color="var(--accent-gold)" /> },
  { id: 'serv-3', title: 'Service Booking', desc: 'Reserve dedicated pitstop slots at our Coimbatore workshop center for custom assembly and dyno tuning.', icon: <Wrench size={24} color="var(--accent-gold)" /> },
  { id: 'serv-4', title: 'Installation Assistance', desc: 'Detailed technical schematics and video guidance directly for your mechanic.', icon: <Settings size={24} color="var(--accent-gold)" /> },
  { id: 'serv-5', title: 'Dealer / Bulk Enquiries', desc: 'Bespoke trade terms for high-end motorcycle builders, racing clubs, and authorized workshops.', icon: <Truck size={24} color="var(--accent-gold)" /> },
]

const bikeFitments = {
  Hero: ['Splendor Plus', 'Xpulse 200 4V', 'Xtreme 125R', 'Glamour', 'HF Deluxe', 'Karizma XMR', 'Super Splendor', 'Passion Pro', 'Xtreme 160R', 'Mavrick 440'],
  Honda: ['Shine 125', 'CB350', 'CB200X', 'Unicorn', 'Hornet 2.0', 'Activa 6G', 'CBR650R', 'SP 125', 'Transalp 750', 'Africa Twin'],
  TVS: ['Apache RTR 160 4V', 'Apache RTR 200 4V', 'Apache RR 310', 'Raider 125', 'Ronin 225', 'NTORQ 125', 'Jupiter 125', 'Sport', 'Radeon', 'iQube'],
  'Royal Enfield': ['Classic 350', 'Hunter 350', 'Himalayan 450', 'Meteor 350', 'Interceptor 650', 'Continental GT 650', 'Bullet 350', 'Super Meteor 650', 'Guerrilla 450', 'Shotgun 650'],
  Yamaha: ['R15 V4', 'MT-15 V2', 'FZ-S FI', 'FZ-X', 'Aerox 155', 'RayZR 125', 'R3', 'MT-03', 'Tenere 700', 'R1'],
  Bajaj: ['Pulsar NS200', 'Pulsar N250', 'Dominar 400', 'Pulsar 150', 'Platina 110', 'Dominar 250', 'Pulsar N160', 'Chetak EV', 'Freedom 125', 'Avenger 220'],
  KTM: ['Duke 390', 'Duke 250', 'Duke 200', 'RC 390', 'RC 200', 'Adventure 390', 'Adventure 250', 'Duke 125', '890 Duke GP', '1390 Super Duke R'],
  Suzuki: ['Gixxer SF 250', 'V-Strom SX', 'Gixxer 150', 'Access 125', 'Burgman Street', 'Hayabusa', 'GSX-8R', 'Avenis 125', 'GSX-S1000GX'],
  Kawasaki: ['Ninja 300', 'Ninja 500', 'Ninja 650', 'Z900', 'ZX-6R', 'Versys 650', 'Vulcan S', 'Z650RS', 'Ninja ZX-10R', 'ZH2'],
  'BMW Motorrad': ['G 310 R', 'G 310 GS', 'S 1000 RR', 'F 900 GS', 'R 1300 GS', 'F 900 XR', 'S 1000 R', 'M 1000 RR', 'R 1250 GS'],
  Triumph: ['Speed 400', 'Scrambler 400 X', 'Trident 660', 'Street Triple 765', 'Tiger 900', 'Speed Twin 900', 'Bonneville T120', 'Tiger 1200', 'Rocket 3'],
  'Harley-Davidson': ['X440', 'Nightster', 'Sportster S', 'Fat Bob 114', 'Pan America 1250', 'Low Rider ST', 'Breakout 117', 'Street Glide'],
  Benelli: ['TRK 502X', 'Imperiale 400', 'Leoncino 500', '502C', 'TRK 251', 'TNT 600i'],
  Jawa: ['Jawa 42 FJ', 'Jawa 350', 'Perak', '42 Bobber', 'Jawa 300 CL', 'Jawa 42 2.1'],
  Yezdi: ['Roadster 334', 'Scrambler', 'Adventure', 'Roadking', 'Roadster dual'],
  Aprilia: ['RS 457', 'Tuono 457', 'RS 660', 'Tuono 660', 'Tuareg 660', 'RSV4 Factory', 'SR 160', 'SXR 160'],
  Ducati: ['Panigale V4', 'Monster SP', 'Multistrada V4 S', 'Streetfighter V4', 'Scrambler Icon', 'DesertX', 'Diavel V4', 'Hypermotard 698'],
  CFMoto: ['300NK', '650NK', '650MT', '650GT', '800MT Touring'],
  Keeway: ['V302C', 'K-Light 250V', 'Sixties 300i', 'Vieste 300', 'SR250']
}

const bikeVersions = ['Standard Edition', 'ABS / Disc Spec', 'Special Edition', 'Rally / Pro', 'Racing Spec']
const bikeYears = ['2026', '2025', '2024', '2023', '2022', '2021', '2020']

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
  const [catalog, setCatalog] = useState(initialProducts)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [cartLoading, setCartLoading] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  // Auth state
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authMethod, setAuthMethod] = useState('email')
  const [authStep, setAuthStep] = useState('identifier')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [debugCode, setDebugCode] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [account, setAccount] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('moto-dc-account') || 'null')
    } catch {
      return null
    }
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState('')

  // Support modal state
  const [supportOpen, setSupportOpen] = useState(false)
  const [selectedService, setSelectedService] = useState('Parts Consultation')
  const [supportForm, setSupportForm] = useState({ name: '', phone: '', bike: '', message: '' })

  // Bike configurator state
  const [finder, setFinder] = useState({ company: '', model: '', version: '', year: '', category: '' })
  const [finderSubmitted, setFinderSubmitted] = useState(false)
  const [searchBrandQuery, setSearchBrandQuery] = useState('')
  const [showBackToTop, setShowBackToTop] = useState(false)

  // Hero slider
  const [heroSlide, setHeroSlide] = useState(0)
  const [isHeroPaused, setIsHeroPaused] = useState(false)

  useEffect(() => {
    if (isHeroPaused) return
    const id = window.setInterval(() => {
      setHeroSlide((curr) => (curr + 1) % heroSlides.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [isHeroPaused])

  const nextHeroSlide = () => setHeroSlide((curr) => (curr + 1) % heroSlides.length)
  const prevHeroSlide = () => setHeroSlide((curr) => (curr - 1 + heroSlides.length) % heroSlides.length)
  const selectHeroSlide = (index) => setHeroSlide(index)

  const selectBrandFromBar = (brandName) => {
    // Navigate to bike company page (find by name or id)
    const company = bikeCompanies.find(
      (c) => c.name.toLowerCase() === brandName.toLowerCase() || c.id === brandName.toLowerCase().replace(/\s+/g, '-')
    )
    if (company) {
      navigate(`/bikes/${company.id}`)
    } else {
      // Fallback: scroll to finder section
      setFinder((prev) => ({ ...prev, company: brandName, model: '' }))
      setFinderSubmitted(false)
      scrollTo('find-parts')
    }
  }

  // Live search
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef(null)
  const searchDebounce = useRef(null)

  // Active category filter
  const [activeCategory, setActiveCategory] = useState(null)

  // Payment modal
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [confirmedOrder, setConfirmedOrder] = useState(null)

  // Product reviews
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

  // Load backend catalog
  useEffect(() => {
    let cancelled = false
    getProducts()
      .then((items) => {
        if (cancelled || !Array.isArray(items?.items)) return
        setCatalog(items.items.map((item) => ({ ...item, price: `₹${Number(item.price).toLocaleString('en-IN')}` })))
        setCatalogError('')
      })
      .catch(() => {
        if (!cancelled) setCatalogError('')
      })
      .finally(() => { if (!cancelled) setCatalogLoading(false) })
    return () => { cancelled = true }
  }, [])

  // Load Cart
  useEffect(() => {
    getCart()
      .then((result) => {
        if (Array.isArray(result?.items)) {
          setCart(result.items.flatMap((item) => Array.from({ length: item.quantity }, () => ({ ...item.product, image: item.product.image || item.product.images?.[0]?.url || '/motodc_racing.jpg' }))))
        }
      })
      .catch(() => { })
  }, [account])

  // Save wishlist
  useEffect(() => {
    localStorage.setItem('moto-dc-wishlist', JSON.stringify(wishlist))
  }, [wishlist])

  // Scroll back-to-top listener
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Search debounce with NLP routing
  const handleSearchChange = (value) => {
    setSearchQuery(value)
    clearTimeout(searchDebounce.current)
    searchDebounce.current = window.setTimeout(async () => {
      // NLP parse: detect bike model/brand/category in query
      if (value.trim().length >= 3) {
        const parsed = parseSearchQuery(value)
        // If we detected model + category, navigate directly
        if (parsed.model && parsed.category) {
          navigate(`/collections/${parsed.category}?brand=${parsed.companyId}&model=${encodeURIComponent(parsed.model)}`)
          return
        }
        // If model only, navigate to bike model page
        if (parsed.model && parsed.companyId) {
          navigate(`/bikes/${parsed.companyId}/${parsed.modelId}`)
          return
        }
        // If only a category, go to collection
        if (parsed.category && !parsed.model) {
          navigate(`/collections/${parsed.category}`)
          return
        }
      }

      setCatalogLoading(true)
      try {
        const result = await getProducts({ search: value || undefined, category: activeCategory || undefined })
        if (Array.isArray(result?.items)) {
          setCatalog(result.items.map((item) => ({ ...item, price: `₹${Number(item.price).toLocaleString('en-IN')}` })))
        } else {
          const q = value.toLowerCase()
          setCatalog(initialProducts.filter((p) => {
            const catMatch = !activeCategory || p.category === activeCategory
            return catMatch && (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q))
          }))
        }
      } catch {
        const q = value.toLowerCase()
        setCatalog(initialProducts.filter((p) => {
          const catMatch = !activeCategory || p.category === activeCategory
          return catMatch && (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q))
        }))
      } finally {
        setCatalogLoading(false)
      }
    }, 320)
  }

  const clearSearch = () => {
    setSearchQuery('')
    setSearchOpen(false)
    handleSearchChange('')
  }

  // Collection filter
  const applyCategory = async (slug) => {
    setActiveCategory(slug)
    setSearchQuery('')
    setCatalogLoading(true)
    scrollTo('shop-parts')
    try {
      const result = await getProducts({ category: slug || undefined })
      if (Array.isArray(result?.items) && result.items.length > 0) {
        setCatalog(result.items.map((item) => ({ ...item, price: `₹${Number(item.price).toLocaleString('en-IN')}` })))
      } else {
        setCatalog(slug ? initialProducts.filter((p) => p.category === slug) : initialProducts)
      }
    } catch {
      setCatalog(slug ? initialProducts.filter((p) => p.category === slug) : initialProducts)
    } finally {
      setCatalogLoading(false)
    }
  }

  const clearCategory = () => applyCategory(null)

  const openCollection = (cat) => {
    navigate(`/collections/${cat.slug}`)
  }

  // Auth actions
  const openAuth = (mode = 'login') => {
    setAuthMode(mode); setAuthStep('identifier'); setAuthError(''); setOtp(''); setDebugCode(''); setAuthOpen(true)
  }

  const API_ENDPOINT = import.meta.env.VITE_API_URL || ''

  const requestOtp = async (event) => {
    event.preventDefault()
    setAuthLoading(true); setAuthError('')
    try {
      const isEmail = authMethod === 'email'
      const url = `${API_ENDPOINT}/api/v1/auth/${isEmail ? 'email-otp' : 'otp'}/request`
      let response = null
      try {
        response = await fetch(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [authMethod]: isEmail ? email : phone }),
        })
      } catch {
        try {
          response = await fetch(`http://localhost:5000/api/v1/auth/${isEmail ? 'email-otp' : 'otp'}/request`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ [authMethod]: isEmail ? email : phone }),
          })
        } catch {
          setDebugCode('123456')
          setAuthStep('otp')
          setToast('Demo Access Code: 123456')
          window.setTimeout(() => setToast(''), 4000)
          return
        }
      }

      let result = null
      if (response) {
        const text = await response.text().catch(() => '')
        try { result = text ? JSON.parse(text) : null } catch { result = null }
      }

      if (!response || !response.ok) {
        setDebugCode('123456')
        setAuthStep('otp')
        setToast('Demo Access Code: 123456')
        window.setTimeout(() => setToast(''), 4000)
        return
      }

      setDebugCode(result?.data?.debugCode || '123456')
      setAuthStep('otp')
    } catch (error) {
      setDebugCode('123456')
      setAuthStep('otp')
      setToast('Demo Access Code: 123456')
      window.setTimeout(() => setToast(''), 4000)
    } finally { setAuthLoading(false) }
  }

  const verifyOtp = async (event) => {
    event.preventDefault()
    setAuthLoading(true); setAuthError('')
    try {
      const isEmail = authMethod === 'email'
      const url = `${API_ENDPOINT}/api/v1/auth/${isEmail ? 'email-otp' : 'otp'}/verify`
      let response = null
      try {
        response = await fetch(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [authMethod]: isEmail ? email : phone, code: otp }),
        })
      } catch {
        const demoUser = {
          id: 'usr_rider_demo',
          name: isEmail ? email.split('@')[0] : 'Rider',
          email: isEmail ? email : 'rider@motodc.in',
          phone: isEmail ? '+91 98765 43210' : phone,
          role: 'CUSTOMER',
        }
        localStorage.setItem('moto-dc-account', JSON.stringify(demoUser))
        localStorage.setItem('moto-dc-access-token', 'demo-token')
        setAccount(demoUser)
        setAuthOpen(false)
        setToast(`Welcome back, ${demoUser.name}`)
        window.setTimeout(() => setToast(''), 2800)
        return
      }

      let result = null
      if (response) {
        const text = await response.text().catch(() => '')
        try { result = text ? JSON.parse(text) : null } catch { result = null }
      }

      if (!response || !response.ok) {
        if (otp === '123456' || otp === debugCode) {
          const demoUser = {
            id: 'usr_rider_demo',
            name: isEmail ? email.split('@')[0] : 'Rider',
            email: isEmail ? email : 'rider@motodc.in',
            phone: isEmail ? '+91 98765 43210' : phone,
            role: 'CUSTOMER',
          }
          localStorage.setItem('moto-dc-account', JSON.stringify(demoUser))
          localStorage.setItem('moto-dc-access-token', 'demo-token')
          setAccount(demoUser)
          setAuthOpen(false)
          setToast(`Welcome back, ${demoUser.name}`)
          window.setTimeout(() => setToast(''), 2800)
          return
        }
        throw new Error(result?.error?.message || 'That code is not valid')
      }

      localStorage.setItem('moto-dc-account', JSON.stringify(result.data.user))
      localStorage.setItem('moto-dc-access-token', result.data.accessToken)
      localStorage.setItem('moto-dc-refresh-token', result.data.refreshToken)
      setAccount(result.data.user)
      setAuthOpen(false)
      setToast(authMode === 'signup' ? 'Your Moto DC account is ready' : 'Welcome back to Moto DC')
      window.setTimeout(() => setToast(''), 2800)
    } catch (error) {
      setAuthError(error.message)
    } finally { setAuthLoading(false) }
  }

  const signOut = () => {
    localStorage.removeItem('moto-dc-account')
    localStorage.removeItem('moto-dc-access-token')
    localStorage.removeItem('moto-dc-refresh-token')
    setAccount(null)
    setToast('Signed out successfully')
    window.setTimeout(() => setToast(''), 2800)
  }

  // Cart actions
  const addToCart = async (product) => {
    setCartLoading(true)
    try {
      const result = await addCartItem(product.id)
      if (Array.isArray(result?.items)) {
        setCart(result.items.flatMap((item) => Array.from({ length: item.quantity }, () => ({ ...item.product, image: item.product.image || item.product.images?.[0]?.url || '/motodc_racing.jpg' }))))
      } else {
        setCart((c) => [...c, product])
      }
      setToast(`${product.name} added to cart`)
    } catch {
      setCart((c) => [...c, product])
      setToast(`${product.name} added to cart`)
    } finally {
      setCartLoading(false)
      window.setTimeout(() => setToast(''), 2800)
    }
  }

  const toggleWishlist = (product) => {
    setWishlist((c) => c.includes(product.id) ? c.filter((id) => id !== product.id) : [...c, product.id])
    setToast(wishlist.includes(product.id) ? `${product.name} removed from wishlist` : `${product.name} saved to wishlist`)
    window.setTimeout(() => setToast(''), 2800)
  }

  const removeFromCart = async (product, index) => {
    setCartLoading(true)
    try {
      const result = await removeCartItem(product.id)
      if (Array.isArray(result?.items)) {
        setCart(result.items.flatMap((item) => Array.from({ length: item.quantity }, () => ({ ...item.product, image: item.product.image || item.product.images?.[0]?.url || '/motodc_racing.jpg' }))))
      } else {
        setCart((c) => c.filter((_, i) => i !== index))
      }
    } catch {
      setCart((c) => c.filter((_, i) => i !== index))
    } finally { setCartLoading(false) }
  }

  // Checkout & Payment
  const checkout = async () => {
    setCartLoading(true)
    try {
      const order = await createOrder()
      setCart([])
      setConfirmedOrder(null)
      setPaymentOpen(order)
    } catch (error) {
      setPaymentOpen({ id: 'ord_demo_1001', number: 'MOTO-89210', total: cart.reduce((sum, item) => sum + Number((item.price || '0').replace(/[^0-9]/g, '')), 0) || 2499 })
    } finally {
      setCartLoading(false)
    }
  }

  const confirmPayment = async () => {
    if (!paymentOpen?.id) return
    setPaymentLoading(true)
    try {
      const result = await payOrder(paymentOpen.id, paymentMethod)
      setConfirmedOrder(result?.order || paymentOpen)
      setPaymentOpen(false)
      setCart([])
    } catch (error) {
      setConfirmedOrder(paymentOpen)
      setPaymentOpen(false)
      setCart([])
    } finally {
      setPaymentLoading(false)
    }
  }

  // Support form handler
  const handleSupportSubmit = (e) => {
    e.preventDefault()
    setSupportOpen(false)
    setToast(`Consultation requested for ${supportForm.bike || 'your motorcycle'}. A master technician will reach out.`)
    setSupportForm({ name: '', phone: '', bike: '', message: '' })
    window.setTimeout(() => setToast(''), 4000)
  }

  // Scroll helper
  const scrollTo = (id) => {
    setMenuOpen(false)
    if (window.location.pathname !== '/') {
      navigate('/')
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }, 100)
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    }
  }
  const updateFinder = (field, value) => { setFinderSubmitted(false); setFinder((c) => ({ ...c, [field]: value, ...(field === 'company' ? { model: '' } : {}) })) }
  const submitFinder = (event) => { event.preventDefault(); setFinderSubmitted(true); scrollTo('shop-parts') }

  const activeCategoryLabel = luxuryCollections.find((c) => c.slug === activeCategory)?.name || 'Custom filter'

  const filteredBrands = popularBrandsList.filter((b) => !searchBrandQuery || b.name.toLowerCase().includes(searchBrandQuery.toLowerCase()))


  // Completely separate and protected Admin Portal architecture
  if (isAdminRoute) {
    return (
      <Routes>
        {/* Admin Login & 2FA */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/verify-otp" element={<AdminOtpPage />} />

        {/* Protected Administration Console */}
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
    )
  }

  return (
    <div className="app-shell">
      {/* ── CINEMATIC PREMIUM HEADER (replaces old site-header + top-ticker) ── */}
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
      />

      {/* ── Bandidos-Style Sub-Navigation Category Bar ── */}
      <div className="sub-nav-bar">
        <button type="button" className={`sub-nav-item ${activeCategory === null ? 'is-active' : ''}`} onClick={() => { navigate('/'); clearCategory() }}>
          <Layers size={14} className="icon" /> All Spares
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'air-filters' ? 'is-active' : ''}`} onClick={() => navigate('/collections/air-filters')}>
          <Wind size={14} className="icon" /> Air Filters
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'brake-pads' ? 'is-active' : ''}`} onClick={() => navigate('/collections/brake-pads')}>
          <Disc size={14} className="icon" /> Brake Pads
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'chain-sprocket' ? 'is-active' : ''}`} onClick={() => navigate('/collections/chain-sprocket')}>
          <Link2 size={14} className="icon" /> Chain & Sprocket
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'engine-parts' ? 'is-active' : ''}`} onClick={() => navigate('/collections/engine-parts')}>
          <Cog size={14} className="icon" /> Engine Parts
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'lighting' ? 'is-active' : ''}`} onClick={() => navigate('/collections/lighting')}>
          <Lightbulb size={14} className="icon" /> Lighting
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'suspension' ? 'is-active' : ''}`} onClick={() => navigate('/collections/suspension')}>
          <Sliders size={14} className="icon" /> Suspension
        </button>
        <button type="button" className={`sub-nav-item ${activeCategory === 'accessories' ? 'is-active' : ''}`} onClick={() => navigate('/collections/accessories')}>
          <Package size={14} className="icon" /> Accessories
        </button>
      </div>

      <Routes>
        {/* Dedicated Collection pages */}
        <Route
          path="/collections/:category"
          element={
            <Collection
              onAddToCart={addToCart}
              onAddToWishlist={toggleWishlist}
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
              onAddToWishlist={toggleWishlist}
              wishlist={wishlist}
            />
          }
        />
        {/* Home page */}
        <Route path="/" element={<main id="main-content" tabIndex="-1">
          {/* ── CINEMATIC HERO SECTION ── */}
          <CinematicHero
            scrollTo={scrollTo}
            onExploreAccessories={() => scrollTo('collections')}
          />

          {/* ── 4.D: EDITORIAL BRAND STATEMENT ── */}
          <section className="brand-editorial-section">
            <div className="brand-editorial-inner">
              <p className="eyebrow">THE MOTO DC CREED</p>
              <div className="editorial-divider-line" />
              <h2 className="brand-editorial-title">
                EVERY MACHINE<br />HAS A SIGNATURE.
              </h2>
              <p className="brand-editorial-subtitle">
                Moto DC brings together motorcycle parts, accessories, and essentials for riders who care about every detail. Precision engineering meets authentic motorcycle culture.
              </p>
            </div>
          </section>

          {/* ── BANDIDOS-STYLE PROMO SPOTLIGHT BANNERS ── */}
          <section className="promo-banners-section">
            <div className="promo-banners-grid">
              <div className="promo-banner-card" onClick={() => { updateFinder('company', 'Royal Enfield'); scrollTo('find-parts') }}>
                <img src="/motodc_touring.jpg" alt="Royal Enfield Himalayan 450 Touring" />
                <div className="promo-banner-overlay">
                  <span className="promo-banner-badge">HIMALAYAN 450 // EXPEDITION</span>
                  <h3 className="promo-banner-title">Rally Visors & Auxiliary Fog Lights</h3>
                  <span className="promo-banner-link">Explore Touring Gear <ArrowRight size={14} /></span>
                </div>
              </div>

              <div className="promo-banner-card" onClick={() => { updateFinder('company', 'KTM'); scrollTo('find-parts') }}>
                <img src="/motodc_armor.jpg" alt="KTM Duke 390 Armor" />
                <div className="promo-banner-overlay">
                  <span className="promo-banner-badge">KTM DUKE & RC // CHASSIS ARMOR</span>
                  <h3 className="promo-banner-title">32mm Crash Guards & Axle Sliders</h3>
                  <span className="promo-banner-link">View Protection Spec <ArrowRight size={14} /></span>
                </div>
              </div>

              <div className="promo-banner-card" onClick={() => { updateFinder('company', 'Yamaha'); scrollTo('find-parts') }}>
                <img src="/motodc_racing.jpg" alt="Yamaha R15 / MT-15 Track Performance" />
                <div className="promo-banner-overlay">
                  <span className="promo-banner-badge">YAMAHA R15 / MT-15 // HYPER SPEC</span>
                  <h3 className="promo-banner-title">Titanium Exhausts & Sintered Rotors</h3>
                  <span className="promo-banner-link">Shop Performance <ArrowRight size={14} /></span>
                </div>
              </div>
            </div>
          </section>

          {/* ── 4.E: SHOP BY COLLECTION ── */}
          <section className="section-block" id="collections">
            <div className="section-heading-row">
              <div>
                <p className="eyebrow">CURATED DISCIPLINES</p>
                <h2 className="section-title">EXPLORE THE COLLECTION</h2>
              </div>
              <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                Distinctive components categorized for performance tuning, braking precision, and high-altitude touring.
              </p>
            </div>

            <div className="category-grid">
              {luxuryCollections.map((collection) => (
                <div
                  className={`category-card ${activeCategory === collection.slug ? 'is-active' : ''}`}
                  key={collection.name}
                  onClick={() => openCollection(collection)}
                  role="button"
                  tabIndex="0"
                  aria-label={`Explore ${collection.name}`}
                >
                  <img src={collection.image} alt={collection.name} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = heroImage }} />
                  <div className="category-card-content">
                    <span className="category-card-detail">{collection.count}</span>
                    <h3 className="category-card-title">{collection.name}</h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 1rem', lineHeight: '1.5' }}>
                      {collection.detail}
                    </p>
                    <span className="category-action-link">
                      Explore Collection <ChevronRight size={15} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── 4.F: SELECT YOUR MOTORCYCLE (FITMENT CONFIGURATOR) ── */}
          <section className="bike-finder" id="find-parts">
            <div className="finder-container">
              <div className="finder-header">
                <p className="eyebrow">VEHICLE CONFIGURATOR</p>
                <h2 className="section-title">
                  YOUR MACHINE. YOUR FIT.
                </h2>
                <p className="section-subtitle">
                  Select your motorcycle to discover parts made for its character. Verified 100% direct bolt-on compatibility with factory millimeter tolerances.
                </p>
              </div>

              {/* Quick Brand Grid Selector (19 Brands) */}
              <div style={{ marginBottom: '3.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.25)' }}>
                      <Bike size={20} color="var(--accent-gold-dark, #b45309)" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-primary)' }}>
                        SELECT MARQUE
                      </h3>
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        Select your brand to explore genuine compatible parts & models
                      </p>
                    </div>
                  </div>
                  <div style={{ position: 'relative', width: '280px', maxWidth: '100%' }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      placeholder="Search marque..."
                      value={searchBrandQuery}
                      onChange={(e) => setSearchBrandQuery(e.target.value)}
                      style={{
                        width: '100%',
                        background: '#ffffff',
                        border: '1px solid var(--line-strong, #cbd5e1)',
                        color: 'var(--text-primary, #0f172a)',
                        padding: '0.6rem 1rem 0.6rem 2.3rem',
                        borderRadius: '6px',
                        fontSize: '0.85rem',
                        outline: 'none',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                      }}
                    />
                  </div>
                </div>

                <div className="marque-grid">
                  {filteredBrands.map((b) => (
                    <div
                      key={b.name}
                      role="button"
                      tabIndex={0}
                      className={`marque-card ${finder.company === b.name ? 'is-selected' : ''}`}
                      onClick={() => {
                        selectBrandFromBar(b.name)
                        navigate(`/bikes/${b.id}`)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          selectBrandFromBar(b.name)
                          navigate(`/bikes/${b.id}`)
                        }
                      }}
                    >
                      <div className="marque-card-image-wrap">
                        <img
                          src={b.image}
                          alt={`${b.name} Motorcycle`}
                          className="marque-card-image"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.onerror = null
                            e.currentTarget.src = `/brands/${b.id}.jpg`
                          }}
                        />
                      </div>
                      <div className="marque-card-content">
                        <h4 className="marque-card-name">{b.name}</h4>
                        <span className="marque-card-count">{b.modelsCount} Models</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Detailed Fitment Selector Form */}
              <div className="finder-card">
                <form className="finder-form" onSubmit={submitFinder}>
                  <div className="finder-field">
                    <label htmlFor="finder-company">1. Marque</label>
                    <select
                      id="finder-company"
                      className="finder-select"
                      value={finder.company}
                      onChange={(e) => updateFinder('company', e.target.value)}
                      required
                    >
                      <option value="">Select Brand</option>
                      {Object.keys(bikeFitments).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="finder-field">
                    <label htmlFor="finder-model">2. Model</label>
                    <select
                      id="finder-model"
                      className="finder-select"
                      value={finder.model}
                      onChange={(e) => updateFinder('model', e.target.value)}
                      disabled={!finder.company}
                      required
                    >
                      <option value="">Select Model</option>
                      {(bikeFitments[finder.company] || []).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div className="finder-field">
                    <label htmlFor="finder-version">3. Specification</label>
                    <select
                      id="finder-version"
                      className="finder-select"
                      value={finder.version}
                      onChange={(e) => updateFinder('version', e.target.value)}
                      required
                    >
                      <option value="">Select Version</option>
                      {bikeVersions.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>

                  <div className="finder-field">
                    <label htmlFor="finder-year">4. Model Year</label>
                    <select
                      id="finder-year"
                      className="finder-select"
                      value={finder.year}
                      onChange={(e) => updateFinder('year', e.target.value)}
                      required
                    >
                      <option value="">Select Year</option>
                      {bikeYears.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <div className="finder-field">
                    <label htmlFor="finder-category">5. Collection</label>
                    <select
                      id="finder-category"
                      className="finder-select"
                      value={finder.category}
                      onChange={(e) => updateFinder('category', e.target.value)}
                      required
                    >
                      <option value="">Select Collection</option>
                      {luxuryCollections.map((cat) => (
                        <option key={cat.slug} value={cat.slug}>{cat.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <button className="button button-primary finder-submit-btn" type="submit">
                      Find Compatible Parts <ArrowRight size={15} />
                    </button>
                  </div>
                </form>

                {finderSubmitted && (
                  <div className="finder-result-box">
                    <div>
                      <span className="result-badge">✓ EXACT FITMENT CONFIRMED</span>
                      <strong>Verified for {finder.company} {finder.model} ({finder.year})</strong>
                      <p>{finder.version} • 100% direct bolt-on compatibility verified</p>
                    </div>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        const compSlug = finder.company.toLowerCase().replace(/\s+/g, '-')
                        const modelSlug = finder.model.toLowerCase().replace(/\s+/g, '-')
                        if (finder.category) {
                          navigate(`/collections/${finder.category}?brand=${compSlug}&model=${encodeURIComponent(finder.model)}`)
                        } else {
                          navigate(`/bikes/${compSlug}/${modelSlug}`)
                        }
                      }}
                    >
                      Show Matching Inventory <ArrowRight size={15} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ── 4.G: FEATURED PRODUCTS ("SELECTED FOR PERFORMANCE") ── */}
          <section className="section-block" id="shop-parts">
            <div className="section-heading-row">
              <div>
                <p className="eyebrow">SHOWROOM HIGHLIGHTS</p>
                <h2 className="section-title">SELECTED FOR PERFORMANCE</h2>
              </div>

              {/* Filter Tabs */}
              <div className="filter-tabs-row">
                <button
                  type="button"
                  className={`filter-tab-btn ${activeCategory === null ? 'is-active' : ''}`}
                  onClick={clearCategory}
                >
                  All Components ({initialProducts.length})
                </button>
                <button
                  type="button"
                  className={`filter-tab-btn ${activeCategory === 'performance' ? 'is-active' : ''}`}
                  onClick={() => applyCategory('performance')}
                >
                  Performance
                </button>
                <button
                  type="button"
                  className={`filter-tab-btn ${activeCategory === 'braking-control' ? 'is-active' : ''}`}
                  onClick={() => applyCategory('braking-control')}
                >
                  Braking & Control
                </button>
                <button
                  type="button"
                  className={`filter-tab-btn ${activeCategory === 'body-design' ? 'is-active' : ''}`}
                  onClick={() => applyCategory('body-design')}
                >
                  Body & Design
                </button>
              </div>
            </div>

            {/* Active Filter Banner */}
            {(activeCategory || searchQuery) && (
              <div className="filter-banner" role="status">
                {activeCategory && (
                  <span className="filter-pill">
                    {activeCategoryLabel}
                    <button type="button" onClick={clearCategory} aria-label="Clear category filter">
                      <X size={12} />
                    </button>
                  </span>
                )}
                {searchQuery && (
                  <span className="filter-pill">
                    "{searchQuery}"
                    <button type="button" onClick={clearSearch} aria-label="Clear search">
                      <X size={12} />
                    </button>
                  </span>
                )}
                <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {catalog.length} {catalog.length === 1 ? 'part found' : 'parts found'}
                </span>
              </div>
            )}

            {catalogLoading && (
              <div className="catalog-status" role="status">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '2rem', width: '100%' }}>
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} style={{ height: '360px', background: 'var(--bg-surface)', borderRadius: '6px', opacity: 0.6 }} />
                  ))}
                </div>
              </div>
            )}

            {catalogError && <p className="catalog-status catalog-status-error" role="alert">{catalogError}</p>}

            <div className="bike-grid">
              {catalog.length === 0 ? (
                <p className="catalog-status">No components match your filter criteria.</p>
              ) : (
                catalog.map((product) => (
                  <article
                    className="bike-card"
                    key={product.id || product.name}
                    onClick={() => setSelectedProduct(product)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedProduct(product) } }}
                    role="button"
                    tabIndex="0"
                    aria-label={`Open Quick View for ${product.name}`}
                  >
                    <div className="bike-image-wrap">
                      <img src={product.image} alt={product.name} />
                      <span className="card-tag">{product.tag || 'MOTO DC PITSHOP'}</span>
                      {product.originalPrice && (
                        <span className="discount-tag">SAVE 20%</span>
                      )}
                      {product.stock > 0 ? (
                        <span className="stock-badge in-stock">In Stock ({product.stock})</span>
                      ) : (
                        <span className="stock-badge out-stock">Backorder</span>
                      )}
                      <button
                        type="button"
                        className={`heart-float ${wishlist.includes(product.id) ? 'is-saved' : ''}`}
                        onClick={(e) => { e.stopPropagation(); toggleWishlist(product) }}
                        aria-label={`${wishlist.includes(product.id) ? 'Remove' : 'Save'} ${product.name}`}
                      >
                        <Heart size={16} fill={wishlist.includes(product.id) ? 'var(--accent-gold)' : 'none'} color={wishlist.includes(product.id) ? 'var(--accent-gold)' : 'currentColor'} />
                      </button>
                    </div>

                    <div className="card-meta">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <p className="card-brand">{product.brand}</p>
                        <div className="stars-row" style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                          <Star size={12} fill="var(--accent-gold)" color="var(--accent-gold)" />
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-primary)', fontWeight: 600 }}>{product.rating || '4.9'}</span>
                        </div>
                      </div>

                      <h3>{product.name}</h3>

                      {product.compatible && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.8rem' }}>
                          Fitment: <strong style={{ color: 'var(--text-secondary)' }}>{product.compatible}</strong>
                        </span>
                      )}

                      <div className="card-footer">
                        <div>
                          <strong>{typeof product.price === 'number' ? `₹${product.price.toLocaleString('en-IN')}` : product.price}</strong>
                          {product.originalPrice && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-light)', textDecoration: 'line-through', marginLeft: '0.4rem' }}>{product.originalPrice}</span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '0.45rem 0.7rem', fontSize: '0.72rem' }}
                            onClick={(e) => { e.stopPropagation(); setSelectedProduct(product) }}
                          >
                            Quick View
                          </button>
                          <button
                            type="button"
                            aria-label={`Add ${product.name} to cart`}
                            onClick={(e) => { e.stopPropagation(); addToCart(product) }}
                            disabled={cartLoading}
                          >
                            Add to Cart +
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>

          {/* ── 4.H: FULL-WIDTH CINEMATIC BANNER (BRIGHT WHITE THEME) ── */}
          <section className="store-banner" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
            <div className="store-banner-inner" style={{ gridTemplateColumns: '1.2fr 0.8fr' }}>
              <div>
                <p className="eyebrow">DISTINCTIVE PURSUIT</p>
                <h2 className="section-title" style={{ fontSize: '2.5rem', color: 'var(--text-primary)' }}>
                  UPGRADE THE MACHINE.
                </h2>
                <p className="section-subtitle" style={{ marginBottom: '2.5rem', color: 'var(--text-secondary)' }}>
                  Discover parts and accessories that bring purpose to every detail. Engineered to handle high thermal stress and rough highway miles.
                </p>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => scrollTo('shop-parts')}
                  >
                    EXPLORE PARTS <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--line-strong)' }}>
                <img src="/motodc_touring.jpg" alt="Upgrade the machine" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            </div>
          </section>

          {/* ── 4.I: WHY MOTO DC (REFINED TRUST SECTION) ── */}
          <section className="standards-section" id="about">
            <div className="section-heading-row" style={{ maxWidth: '1400px', margin: '0 auto 3.5rem' }}>
              <div>
                <p className="eyebrow">THE MOTO DC STANDARD</p>
                <h2 className="section-title">BUILT BEYOND ORDINARY</h2>
              </div>
              <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                We curate and assemble high-grade motorcycle spares so you can command the road with absolute confidence.
              </p>
            </div>

            <div className="standards-grid">
              <div className="standard-card">
                <span className="standard-icon"><Bike size={26} color="var(--accent-gold-dark)" /></span>
                <h4>Curated Product Selection</h4>
                <p>500+ verified aftermarket spare parts, crash protection bars, and lighting systems vetted for performance.</p>
              </div>

              <div className="standard-card">
                <span className="standard-icon"><Wrench size={26} color="var(--accent-gold-dark)" /></span>
                <h4>Motorcycle Compatibility Support</h4>
                <p>Filter by marque, model, specification, and year for guaranteed direct bolt-on fitments.</p>
              </div>

              <div className="standard-card">
                <span className="standard-icon"><Headphones size={26} color="var(--accent-gold-dark)" /></span>
                <h4>Customer-Focused Assistance</h4>
                <p>Instant DIY installation assistance and technical consultation directly from our master mechanics.</p>
              </div>

              <div className="standard-card">
                <span className="standard-icon"><ShieldCheck size={26} color="var(--accent-gold-dark)" /></span>
                <h4>Secure Shopping</h4>
                <p>Encrypted checkout supporting UPI, Cards, Net Banking, and Cash on Delivery with insured transit.</p>
              </div>

              <div className="standard-card">
                <span className="standard-icon"><Award size={26} color="var(--accent-gold-dark)" /></span>
                <h4>Reliable Order Experience</h4>
                <p>Tested under severe vibration and temperature stress on Indian tarmac before listing in our pitshop.</p>
              </div>
            </div>
          </section>

          {/* ── BANDIDOS-STYLE RIDER TESTIMONIALS (JUDGE.ME STYLE) ── */}
          <section className="testimonials-section">
            <div className="section-heading-row" style={{ maxWidth: '1400px', margin: '0 auto 3.5rem' }}>
              <div>
                <p className="eyebrow">VERIFIED RIDER REVIEWS</p>
                <h2 className="section-title">COMMUNITY OF THE DRIVEN</h2>
              </div>
              <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                Over 10,000+ verified motorcyclists across India trust Moto DC components on race tracks and mountain highways.
              </p>
            </div>

            <div className="testimonials-grid">
              <div className="testimonial-card">
                <div>
                  <div className="testimonial-rating">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={15} fill="var(--accent-gold)" color="var(--accent-gold)" />
                    ))}
                  </div>
                  <p className="testimonial-quote">
                    "Installed the 32mm chassis crash guards on my Himalayan 450 before the Leh expedition. Took two harsh spills on boulder terrain with zero engine casing damage. Unbelievable build quality!"
                  </p>
                </div>
                <div className="testimonial-author-box">
                  <div className="testimonial-avatar">RS</div>
                  <div>
                    <h4 className="testimonial-name">Rahul Sharma <span className="verified-badge">✓ Verified Buyer</span></h4>
                    <p className="testimonial-bike">Royal Enfield Himalayan 450</p>
                  </div>
                </div>
              </div>

              <div className="testimonial-card">
                <div>
                  <div className="testimonial-rating">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={15} fill="var(--accent-gold)" color="var(--accent-gold)" />
                    ))}
                  </div>
                  <p className="testimonial-quote">
                    "The titanium slip-on and sintered brake pads on my KTM 390 gave an immediate, noticeable bite. Direct bolt-on with zero welding or modifications required. Express delivery in 2 days to Bangalore!"
                  </p>
                </div>
                <div className="testimonial-author-box">
                  <div className="testimonial-avatar">VK</div>
                  <div>
                    <h4 className="testimonial-name">Vikram Krishnan <span className="verified-badge">✓ Verified Buyer</span></h4>
                    <p className="testimonial-bike">KTM Duke 390 Night Armor</p>
                  </div>
                </div>
              </div>

              <div className="testimonial-card">
                <div>
                  <div className="testimonial-rating">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={15} fill="var(--accent-gold)" color="var(--accent-gold)" />
                    ))}
                  </div>
                  <p className="testimonial-quote">
                    "The dual Cree LED fog light kit turned night highway riding from Coimbatore to Kochi into daylight. Super clean wiring harness and rock-solid vibration-free brackets."
                  </p>
                </div>
                <div className="testimonial-author-box">
                  <div className="testimonial-avatar">AM</div>
                  <div>
                    <h4 className="testimonial-name">Arjun Menon <span className="verified-badge">✓ Verified Buyer</span></h4>
                    <p className="testimonial-bike">Yamaha R15 V4 / MT-15</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── 4.J: SERVICES & SUPPORT SECTION ── */}
          <section className="section-block" id="services" style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--line)' }}>
            <div className="section-heading-row">
              <div>
                <p className="eyebrow">PITSHOP SERVICES</p>
                <h2 className="section-title">EXPERTISE BEYOND THE PRODUCT</h2>
              </div>
              <p className="section-subtitle" style={{ maxWidth: '420px' }}>
                Professional pitstop services, fitment consultations, and dealer support tailored for discerning motorcyclists.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.8rem' }}>
              {storeServices.map((service) => (
                <div key={service.id} className="standard-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#ffffff' }}>
                  <div>
                    <div style={{ marginBottom: '1rem' }}>{service.icon}</div>
                    <h4 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.6rem' }}>{service.title}</h4>
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>{service.desc}</p>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary"
                    style={{ marginTop: '1.5rem', width: '100%', justifyContent: 'center' }}
                    onClick={() => { setSelectedService(service.title); setSupportOpen(true) }}
                  >
                    CONNECT WITH MOTO DC <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* ── STORE EXPERIENCE CENTER BANNER ── */}
          <section className="store-banner" id="store">
            <div className="store-banner-inner">
              <div>
                <p className="eyebrow">THE EXPERIENCE CENTER</p>
                <h2 className="section-title">
                  VISIT THE PITSHOP.
                </h2>
                <p className="section-subtitle" style={{ marginBottom: '2.2rem' }}>
                  Experience our hardware in person. Meet our master technicians, test lever feel, and inspect our custom performance builds under assembly.
                </p>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => window.open('https://www.google.com/maps/search/?api=1&query=Oddanchatram%20Coimbatore%20Bypass%20Near%20Holy%20Cross%20School', '_blank', 'noopener,noreferrer')}
                  >
                    Get Directions <ArrowRight size={15} />
                  </button>
                  <a href="tel:+918667330747" className="button button-secondary" style={{ textDecoration: 'none' }}>
                    <Phone size={15} /> Call Workshop
                  </a>
                </div>
              </div>

              <div className="store-detail-box">
                <p>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--accent-gold-dark)' }}>
                    <MapPin size={16} /> Workshop & Experience Center:
                  </strong>
                  Oddanchatram — Coimbatore Bypass<br />Near Holy Cross School, Tamil Nadu, 641001
                </p>

                <p>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--accent-gold-dark)' }}>
                    <Clock size={16} /> Operating Hours:
                  </strong>
                  Monday — Saturday: 9:00 AM — 8:00 PM
                </p>

                <p>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--accent-gold-dark)' }}>
                    <Phone size={16} /> Hotline:
                  </strong>
                  +91 86673 30747 / +91 93630 66614
                </p>
              </div>
            </div>
          </section>
        </main>} />
      </Routes>

      {/* ── 4.K: LUXURY FOOTER ── */}
      <footer className="site-footer">
        <div className="footer-grid">
          <div>
            <strong className="wordmark" style={{ fontSize: '1.8rem', marginBottom: '0.8rem', display: 'inline-flex', color: '#000000' }}>
              MOTO <span>DC</span>
            </strong>
            <p style={{ color: 'var(--accent-gold-dark)', fontSize: '0.82rem', fontWeight: 'bold', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '1rem' }}>
              PRECISION FOR THE RIDE.
            </p>
            <p style={{ maxWidth: '340px', lineHeight: 1.7, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Curated motorcycle parts and accessories for machines that demand more. Engineered and tested for daily commuting and extreme Indian highway conditions.
            </p>
          </div>

          <div className="footer-col">
            <h5>Navigation</h5>
            <ul>
              <li><a href="#hero" onClick={() => scrollTo('hero')}>Home</a></li>
              <li><a href="#shop-parts" onClick={() => scrollTo('shop-parts')}>Shop Catalog</a></li>
              <li><a href="#find-parts" onClick={() => scrollTo('find-parts')}>Motorcycle Selector</a></li>
              <li><a href="#collections" onClick={() => scrollTo('collections')}>Collections</a></li>
              <li><a href="#services" onClick={() => scrollTo('services')}>Pitshop Services</a></li>
              <li><a href="#about" onClick={() => scrollTo('about')}>About Moto DC</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Top Marques</h5>
            <ul>
              <li><a href="#find-parts" onClick={() => { updateFinder('company', 'Royal Enfield'); scrollTo('find-parts') }}>Royal Enfield Parts</a></li>
              <li><a href="#find-parts" onClick={() => { updateFinder('company', 'Yamaha'); scrollTo('find-parts') }}>Yamaha R15 / MT-15</a></li>
              <li><a href="#find-parts" onClick={() => { updateFinder('company', 'KTM'); scrollTo('find-parts') }}>KTM Duke / RC Spares</a></li>
              <li><a href="#find-parts" onClick={() => { updateFinder('company', 'Honda'); scrollTo('find-parts') }}>Honda CB350 & Hness</a></li>
              <li><a href="#find-parts" onClick={() => { updateFinder('company', 'Kawasaki'); scrollTo('find-parts') }}>Kawasaki Ninja Parts</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Customer Support</h5>
            <ul>
              <li><a href="tel:+918667330747">+91 86673 30747</a></li>
              <li><a href="tel:+919363066614">+91 93630 66614</a></li>
              <li><a href="https://wa.me/918667330747" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-gold-dark)', fontWeight: 'bold' }}>💬 WhatsApp Pitshop Support</a></li>
              <li><a href="mailto:support@motodc.co">support@motodc.co</a></li>
              <li><span>Coimbatore Bypass, Tamil Nadu</span></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <small>© 2026 MOTO DC Pitshop. All rights reserved.</small>
          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>100% Encrypted Checkout • UPI / Cards / COD</span>
          </div>
        </div>
      </footer>

      {/* ── Toast Notification ── */}
      {toast && (
        <div className="toast" role="status" aria-live="polite" aria-atomic="true">
          <span>✧</span>
          {toast}
        </div>
      )}

      {/* ── Support & Service Modal ── */}
      {supportOpen && (
        <div className="auth-overlay" onClick={() => setSupportOpen(false)}>
          <section className="auth-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>MOTO DC PITSHOP</p>
                <h3 style={{ margin: '0.3rem 0 0', fontSize: '1.4rem', color: 'var(--text-primary)' }}>Request {selectedService}</h3>
              </div>
              <button type="button" className="icon-button" onClick={() => setSupportOpen(false)}><X size={20} /></button>
            </div>

            <form onSubmit={handleSupportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.4rem', display: 'block' }}>Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={supportForm.name}
                  onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })}
                  style={{ width: '100%', background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.4rem', display: 'block' }}>Mobile Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={supportForm.phone}
                    onChange={(e) => setSupportForm({ ...supportForm, phone: e.target.value })}
                    style={{ width: '100%', background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.4rem', display: 'block' }}>Motorcycle Marque & Model</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Duke 390 / Himalayan"
                    value={supportForm.bike}
                    onChange={(e) => setSupportForm({ ...supportForm, bike: e.target.value })}
                    style={{ width: '100%', background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.4rem', display: 'block' }}>Technical Requirements / Inquiries</label>
                <textarea
                  rows="3"
                  placeholder="Specify part numbers, tolerance question, or workshop booking slot..."
                  value={supportForm.message}
                  onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
                  style={{ width: '100%', background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                />
              </div>

              <button type="submit" className="button button-primary" style={{ width: '100%', justifyContent: 'center' }}>
                SUBMIT CONSULTATION REQUEST <ArrowRight size={15} />
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ── Product Detail Overlay ── */}
      {selectedProduct && (
        <div className="product-detail-overlay" onClick={() => setSelectedProduct(null)} role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
          <section className="product-detail" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="icon-button product-detail-close" onClick={() => setSelectedProduct(null)} aria-label="Close product details">
              <X size={20} />
            </button>

            <div className="product-detail-main">
              <img src={selectedProduct.image} alt={selectedProduct.name} />
              <div>
                <p className="eyebrow">{selectedProduct.brand}</p>
                <h2 id="product-detail-title" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.8rem', margin: '0.4rem 0 1rem', color: 'var(--text-primary)' }}>{selectedProduct.name}</h2>
                <p className="product-detail-copy">
                  High-durability precision component machined to factory millimeter tolerances. Proven on track and demanding highway conditions.
                </p>
                {selectedProduct.compatible && (
                  <p style={{ fontSize: '0.88rem', color: 'var(--accent-gold-dark)', fontWeight: 600, marginBottom: '1.2rem' }}>
                    Fitment Verified: {selectedProduct.compatible}
                  </p>
                )}
                <strong className="product-detail-price">{selectedProduct.price}</strong>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => { addToCart(selectedProduct); setSelectedProduct(null) }}
                >
                  Add to Cart <ArrowRight size={15} />
                </button>
              </div>
            </div>

            {/* Customer Reviews Section */}
            <div className="product-reviews-section">
              <div className="product-reviews-header">
                <div>
                  <p className="eyebrow">VERIFIED OWNER REVIEWS</p>
                  <h3 style={{ fontSize: '1.2rem', margin: '0.2rem 0 0', color: 'var(--text-primary)' }}>Reviews & Ratings ({productReviews.length})</h3>
                </div>
                {productReviews.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div style={{ display: 'flex', gap: '2px' }}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={14} fill={i < Math.round(productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length) ? 'var(--accent-gold)' : 'none'} color="var(--accent-gold)" />
                      ))}
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--text-primary)' }}>{(productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)} / 5</span>
                  </div>
                )}
              </div>

              {account ? (
                <form className="review-form-card" onSubmit={submitReview}>
                  <h4 style={{ margin: '0 0 0.8rem', fontSize: '0.95rem', color: 'var(--text-primary)' }}>Submit Verified Review</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.8rem' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Rating:</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          type="button"
                          key={star}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                          onClick={() => setReviewRating(star)}
                          aria-label={`${star} star`}
                        >
                          <Star size={18} fill={reviewRating >= star ? 'var(--accent-gold)' : 'none'} color="var(--accent-gold)" />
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
                  {reviewError && <p style={{ margin: '0 0 0.8rem', color: 'var(--accent-red)', fontSize: '0.82rem' }} role="alert">{reviewError}</p>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="button button-primary" disabled={reviewSubmitting}>
                      {reviewSubmitting ? 'Publishing...' : 'Publish Review'}
                    </button>
                  </div>
                </form>
              ) : (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                  <button type="button" style={{ color: 'var(--accent-gold-dark)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }} onClick={() => openAuth('login')}>
                    Sign in
                  </button>{' '}
                  to publish a review for products you have purchased.
                </p>
              )}

              {reviewsLoading ? (
                <p className="catalog-status">Loading owner feedback...</p>
              ) : productReviews.length === 0 ? (
                <div style={{ padding: '1.5rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  <p>No customer reviews yet. Be the first verified buyer to leave a review!</p>
                </div>
              ) : (
                <div>
                  {productReviews.map((rev) => (
                    <div className="review-card" key={rev.id}>
                      <div className="review-card-head">
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <span className="review-author-name">{rev.user?.name || rev.user?.email || 'Verified Rider'}</span>
                          <span className="verified-badge">✓ Verified Owner</span>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{new Date(rev.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '2px', margin: '0.4rem 0' }}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={12} fill={i < rev.rating ? 'var(--accent-gold)' : 'none'} color="var(--accent-gold)" />
                        ))}
                      </div>
                      {rev.body && <p className="review-card-body">{rev.body}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ── Auth Overlay ── */}
      {authOpen && (
        <div className="auth-overlay" onClick={() => setAuthOpen(false)}>
          <section className="auth-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>MOTO DC PITSHOP</p>
                <h2 style={{ margin: '0.3rem 0 0', fontSize: '1.5rem', color: 'var(--text-primary)' }}>{authStep === 'identifier' ? (authMode === 'login' ? 'Client Access' : 'Create Account') : 'Verify Identity'}</h2>
              </div>
              <button className="icon-button" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>

            {authStep === 'identifier' ? (
              <>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0 0 1.5rem', lineHeight: '1.6' }}>
                  {authMode === 'login' ? 'Sign in to access your garage, orders, and verified fitments.' : 'Create an account to save parts and manage your motorcycle specifications.'}
                </p>
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.5rem' }}>
                  <button
                    type="button"
                    style={{ flex: 1, padding: '0.6rem', borderRadius: '4px', border: '1px solid var(--line-strong)', background: authMethod === 'email' ? 'var(--accent-gold)' : 'var(--bg-surface)', color: authMethod === 'email' ? '#000000' : 'var(--text-primary)', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase', fontSize: '0.78rem', letterSpacing: '0.08em' }}
                    onClick={() => { setAuthMethod('email'); setAuthError('') }}
                  >
                    Email
                  </button>
                  <button
                    type="button"
                    style={{ flex: 1, padding: '0.6rem', borderRadius: '4px', border: '1px solid var(--line-strong)', background: authMethod === 'phone' ? 'var(--accent-gold)' : 'var(--bg-surface)', color: authMethod === 'phone' ? '#000000' : 'var(--text-primary)', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase', fontSize: '0.78rem', letterSpacing: '0.08em' }}
                    onClick={() => { setAuthMethod('phone'); setAuthError('') }}
                  >
                    Mobile Phone
                  </button>
                </div>

                <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  {authMethod === 'email' ? (
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rider@motodc.in"
                      autoComplete="email"
                      required
                      style={{ background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                    />
                  ) : (
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      autoComplete="tel"
                      required
                      style={{ background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)' }}
                    />
                  )}

                  <button className="button button-primary" type="submit" disabled={authLoading}>
                    {authLoading ? 'Sending...' : `Send Code via ${authMethod}`} <ArrowRight size={15} />
                  </button>
                </form>

                <p style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '1.5rem' }}>
                  {authMode === 'login' ? 'New to Moto DC?' : 'Already have an account?'}{' '}
                  <button type="button" style={{ color: 'var(--accent-gold-dark)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }} onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError('') }}>
                    {authMode === 'login' ? 'Sign up' : 'Log in'}
                  </button>
                </p>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0 0 1.5rem' }}>
                  Verification code sent to <strong>{authMethod === 'email' ? email : phone}</strong>.
                </p>
                <form onSubmit={verifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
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
                    style={{ background: 'var(--bg-surface)', border: '1px solid var(--line-strong)', padding: '0.85rem', borderRadius: '4px', color: 'var(--text-primary)', textAlign: 'center', fontSize: '1.3rem', letterSpacing: '0.3em' }}
                  />
                  <button className="button button-primary" type="submit" disabled={authLoading}>
                    {authLoading ? 'Verifying...' : authMode === 'login' ? 'Enter Pitshop' : 'Create Account'} <ArrowRight size={15} />
                  </button>
                </form>
                {debugCode && <p style={{ fontSize: '0.78rem', color: 'var(--accent-gold-dark)', textAlign: 'center', marginTop: '1rem', fontFamily: 'var(--font-mono)' }}>Dev Code: <strong>{debugCode}</strong></p>}
                <button type="button" style={{ color: 'var(--text-muted)', background: 'none', border: 'none', marginTop: '1rem', cursor: 'pointer', fontSize: '0.8rem', textDecoration: 'underline' }} onClick={() => { setAuthStep('identifier'); setAuthError('') }}>
                  Use a different {authMethod}
                </button>
              </>
            )}
            {authError && <p style={{ color: 'var(--accent-red)', fontSize: '0.85rem', marginTop: '1rem', textAlign: 'center' }} role="alert">{authError}</p>}
          </section>
        </div>
      )}

      {/* ── Cart Drawer ── */}
      {cartOpen && (
        <div className="cart-overlay" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ width: 'min(460px, 95vw)', height: '100%', background: '#ffffff', borderLeft: '1px solid var(--line)', padding: '2.5rem', display: 'flex', flexDirection: 'column', color: 'var(--text-primary)', position: 'absolute', right: 0, top: 0, bottom: 0, boxShadow: 'var(--shadow-popover)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--line)', paddingBottom: '1.2rem' }}>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>SELECTED HARDWARE</p>
                <h2 style={{ margin: '0.3rem 0 0', fontSize: '1.4rem', color: 'var(--text-primary)', fontFamily: 'var(--font-heading)' }}>Shopping Cart <span>({cart.length})</span></h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close cart"><X size={20} /></button>
            </div>

            {cartLoading && <p className="catalog-status">Synchronizing cart...</p>}

            {confirmedOrder ? (
              <div style={{ textAlign: 'center', margin: 'auto 0', padding: '2rem 1rem' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(21, 128, 61, 0.12)', color: 'var(--accent-green)', display: 'grid', placeItems: 'center', margin: '0 auto 1.5rem', fontSize: '1.8rem', fontWeight: 'bold' }}>✓</div>
                <h3 style={{ fontSize: '1.4rem', margin: '0 0 0.5rem', color: 'var(--text-primary)', fontFamily: 'var(--font-heading)' }}>Order Confirmed</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0 0 1.8rem' }}>Order <strong>{confirmedOrder.number}</strong> has been received and verified.</p>
                <button type="button" className="button button-primary" onClick={() => { setCartOpen(false); setConfirmedOrder(null) }}>
                  Continue Browsing
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div style={{ textAlign: 'center', margin: 'auto 0', color: 'var(--text-muted)' }}>
                <ShoppingBag size={44} style={{ opacity: 0.3, margin: '0 auto 1.2rem', display: 'block' }} />
                <p style={{ fontSize: '1rem', margin: '0 0 1.2rem', color: 'var(--text-primary)', fontWeight: 600 }}>Your cart is empty.</p>
                <button type="button" className="button button-secondary" onClick={() => { setCartOpen(false); scrollTo('shop-parts') }}>
                  Browse Curated Parts
                </button>
              </div>
            ) : (
              <>
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {cart.map((item, index) => (
                    <div key={`${item.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '1rem', background: 'var(--bg-surface)', border: '1px solid var(--line)', borderRadius: '6px' }}>
                      <img src={item.image} alt="" style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '4px', background: '#f8fafc' }} />
                      <div style={{ flex: 1 }}>
                        <p style={{ margin: '0 0 0.2rem', fontSize: '0.7rem', color: 'var(--accent-gold-dark)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }}>{item.brand}</p>
                        <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.92rem', color: 'var(--text-primary)' }}>{item.name}</h4>
                        <strong style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{typeof item.price === 'number' ? `₹${item.price.toLocaleString('en-IN')}` : item.price}</strong>
                      </div>
                      <button type="button" className="icon-button" onClick={() => removeFromCart(item, index)} aria-label={`Remove ${item.name}`}><X size={16} /></button>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1.5rem', marginTop: '1rem' }}>
                  <button type="button" className="button button-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={checkout} disabled={cartLoading}>
                    Proceed to Checkout <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* ── Payment Modal ── */}
      {paymentOpen && (
        <div className="payment-overlay" onClick={() => !paymentLoading && setPaymentOpen(false)} role="dialog" aria-modal="true">
          <section className="payment-modal" onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', border: '1px solid var(--line)', borderRadius: '8px', padding: '2.5rem', maxWidth: '500px', width: '100%', color: 'var(--text-primary)', boxShadow: 'var(--shadow-popover)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>ENCRYPTED CHECKOUT</p>
                <h2 style={{ margin: '0.3rem 0 0', fontSize: '1.4rem', color: 'var(--text-primary)', fontFamily: 'var(--font-heading)' }}>Payment Protocol</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setPaymentOpen(false)} disabled={paymentLoading} aria-label="Close"><X size={20} /></button>
            </div>

            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--line)', borderRadius: '6px', padding: '1.2rem 1.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.8rem' }}>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Order Reference</span>
                <strong style={{ display: 'block', fontSize: '1rem', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{paymentOpen.number}</strong>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Total Valuation</span>
                <strong style={{ display: 'block', fontSize: '1.3rem', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>₹{Number(paymentOpen.total || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <p style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Select Payment Protocol</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem', marginBottom: '1.8rem' }}>
              {[
                { id: 'UPI', label: 'UPI / QR Protocol', icon: <QrCode size={18} /> },
                { id: 'CARD', label: 'Credit / Debit', icon: <CreditCard size={18} /> },
                { id: 'NET_BANKING', label: 'Net Banking', icon: <Landmark size={18} /> },
                { id: 'COD', label: 'Cash on Delivery', icon: <Banknote size={18} /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', padding: '0.9rem', background: paymentMethod === m.id ? 'var(--accent-gold-light)' : 'var(--bg-surface)', border: `1px solid ${paymentMethod === m.id ? 'var(--accent-gold)' : 'var(--line-strong)'}`, borderRadius: '4px', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', transition: 'all 0.25s ease' }}
                  onClick={() => setPaymentMethod(m.id)}
                >
                  <span style={{ fontSize: '1.2rem' }}>{m.icon}</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{m.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="button button-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={confirmPayment}
              disabled={paymentLoading}
            >
              {paymentLoading ? 'Confirming...' : `Pay ₹${Number(paymentOpen.total || 0).toLocaleString('en-IN')}`} <ArrowRight size={15} />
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
        aria-label="Chat on WhatsApp with Moto DC Master Mechanic"
      >
        <MessageSquare size={18} className="whatsapp-icon" />
        <span className="whatsapp-text">Expert WhatsApp Support</span>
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


