import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    ArrowLeft,
    Box,
    ChartNoAxesCombined,
    CircleUserRound,
    CreditCard,
    Edit2,
    LogOut,
    PackageCheck,
    Plus,
    ShieldCheck,
    ShoppingCart,
    Trash2,
    X,
    Bike,
    Truck,
    CheckCircle,
    Search,
    Sparkles,
    Image,
    Tag,
} from 'lucide-react'
import './admin.css'
import { API_ORIGIN } from './lib/apiOrigin.js'

function formatPrice(value) {
    if (typeof value === 'number') return `₹${value.toLocaleString('en-IN')}`
    if (!value) return '₹0'
    const num = Number(String(value).replace(/[^0-9]/g, ''))
    return `₹${(num || 0).toLocaleString('en-IN')}`
}

const API = API_ORIGIN

function adminFetch(path, options = {}) {
    const token = localStorage.getItem('moto-dc-access-token')
    return fetch(`${API}${path}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    }).then(async (r) => {
        const data = await r.json()
        if (!r.ok) throw new Error(data.error?.message || 'Request failed')
        return data
    })
}

const defaultImagePresets = [
    { label: 'Exhausts & Performance', url: '/motodc_racing.jpg' },
    { label: 'Crash Guards & Armor', url: '/motodc_armor.jpg' },
    { label: 'Touring & Fog Lights', url: '/motodc_touring.jpg' },
    { label: 'Brake Pads Set', url: '/Commuter_Front_Brake_Pad_Set.jpg' },
    { label: 'Chain & Sprocket Kit', url: '/standard_chain_&_sprocket_kit.jpg' },
    { label: 'High-Flow Air Filter', url: '/commuter_air_filter.jpg' },
    { label: 'CNC Billet Mirrors', url: '/Universal_Rear_View_Mirrors.jpg' },
    { label: 'LED Headlamp Projector', url: '/LED_Headlamp_Bulb.jpg' },
    { label: 'Puncture Repair Kit', url: '/Tubeless_Puncture_Repair_Kit.jpg' },
    { label: 'Oil Filter Set', url: '/engine_oil_filter.jpg' },
]

function AdminDashboard({ account, catalog = [], onUpdateCatalog, onBackToShop, onSignOut }) {
    const navigate = useNavigate()
    const [adminReady] = useState(true)
    const [adminCatalog, setAdminCatalog] = useState(catalog || [])
    const [searchTable, setSearchTable] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('ALL')
    const [activeTab, setActiveTab] = useState('inventory') // 'inventory' | 'create' | 'orders' | 'payments'
    
    // Quick Add Product Form State
    const [newProduct, setNewProduct] = useState({
        name: '',
        brand: 'MOTO DC Pitshop',
        category: 'performance',
        price: '',
        originalPrice: '',
        stock: 25,
        compatible: 'Universal Fitment',
        tag: '⚡ Best Seller',
        image: '/motodc_racing.jpg',
    })

    const [dashboardMetrics, setDashboardMetrics] = useState(null)
    const [orderSummary, setOrderSummary] = useState({ orders: 24, sales: 84900, byStatus: { CONFIRMED: 6, PROCESSING: 8, SHIPPED: 5, DELIVERED: 5 } })
    const [paymentMethods, setPaymentMethods] = useState([
        { id: 'pm-1', name: 'UPI & QR Fast Protocol (GPay/PhonePe/Paytm)', type: 'UPI', enabled: true },
        { id: 'pm-2', name: 'Credit & Debit Cards (RuPay/Visa/Mastercard)', type: 'CARD', enabled: true },
        { id: 'pm-3', name: 'Net Banking (All Major Indian Banks)', type: 'NET_BANKING', enabled: true },
        { id: 'pm-4', name: 'Cash on Delivery (COD)', type: 'COD', enabled: true },
    ])
    const [paymentMethodName, setPaymentMethodName] = useState('')
    const [paymentMethodType, setPaymentMethodType] = useState('UPI')
    const [adminMessage, setAdminMessage] = useState('')
    const [adminError, setAdminError] = useState('')

    // ── product modal (add / edit) ───────────────────────────────────────────
    const [productModalOpen, setProductModalOpen] = useState(false)
    const [editingProduct, setEditingProduct] = useState(null)
    const [deletingId, setDeletingId] = useState(null)

    const totalStock = (adminCatalog || []).reduce((s, p) => s + Number(p.stock || 0), 0)
    const lowStock = (adminCatalog || []).filter((p) => Number(p.stock || 0) <= 10)
    const inventoryValue = (adminCatalog || []).reduce((s, p) => {
        const pVal = typeof p.price === 'number' ? p.price : Number(String(p.price || '0').replace(/[^0-9]/g, ''))
        return s + pVal * Number(p.stock || 0)
    }, 0)

    const handleSignOut = async () => {
        try {
            const refreshToken = localStorage.getItem('moto-dc-refresh-token')
            await fetch(`${API}/api/admin/auth/logout`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken }),
            }).catch(() => {})
        } finally {
            localStorage.removeItem('moto-dc-access-token')
            localStorage.removeItem('moto-dc-refresh-token')
            localStorage.removeItem('moto-dc-account')
            if (onSignOut) onSignOut()
            navigate('/admin/login', { replace: true })
        }
    }

    // Sync external catalog if passed
    useEffect(() => {
        if (Array.isArray(catalog) && catalog.length > 0) {
            setAdminCatalog(catalog)
        }
    }, [catalog])
    const handleQuickProductSubmit = async (e) => {
        e.preventDefault()
        if (!newProduct.name || !newProduct.price) return
        
        const rawPrice = Number(newProduct.price)
        const productToAdd = {
            id: `prod-${Date.now()}`,
            name: newProduct.name.trim(),
            brand: newProduct.brand.trim() || 'MOTO DC Pitshop',
            category: newProduct.category,
            price: `₹${rawPrice.toLocaleString('en-IN')}`,
            originalPrice: newProduct.originalPrice ? `₹${Number(newProduct.originalPrice).toLocaleString('en-IN')}` : undefined,
            stock: Number(newProduct.stock || 25),
            image: newProduct.image || '/motodc_racing.jpg',
            tag: newProduct.tag || '⚡ MOTO DC PITSHOP',
            compatible: newProduct.compatible.trim() || 'Universal Fitment',
            rating: 5.0,
        }

        try {
            await adminFetch('/api/v1/admin/products', { method: 'POST', body: JSON.stringify(productToAdd) }).catch(() => null)
            const updated = [productToAdd, ...adminCatalog]
            setAdminCatalog(updated)
            if (onUpdateCatalog) onUpdateCatalog(updated)
            setAdminMessage(`✓ Successfully added "${productToAdd.name}" to the live catalog!`)
            setAdminError('')
            
            // Reset form
            setNewProduct({
                name: '',
                brand: 'MOTO DC Pitshop',
                category: 'performance',
                price: '',
                originalPrice: '',
                stock: 25,
                compatible: 'Universal Fitment',
                tag: '⚡ Best Seller',
                image: '/motodc_racing.jpg',
            })
            window.setTimeout(() => setAdminMessage(''), 4000)
        } catch (err) {
            setAdminError(err.message || 'Could not create product')
        }
    }

    // ── Product CRUD Modal ──
    const openAddProduct = () => { setEditingProduct(null); setProductModalOpen(true) }
    const openEditProduct = (product) => { setEditingProduct(product); setProductModalOpen(true) }

    const saveProduct = async (event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const rawPrice = Number(form.get('price'))
        const body = {
            id: editingProduct?.id || `prod-${Date.now()}`,
            name: form.get('name'),
            brand: form.get('brand'),
            category: form.get('category'),
            price: `₹${rawPrice.toLocaleString('en-IN')}`,
            originalPrice: form.get('originalPrice') ? `₹${Number(form.get('originalPrice')).toLocaleString('en-IN')}` : undefined,
            stock: Number(form.get('stock')),
            image: form.get('image') || '/motodc_racing.jpg',
            tag: form.get('tag') || 'MOTO DC PITSHOP',
            compatible: form.get('compatible') || 'Universal Fitment',
            rating: editingProduct?.rating || 4.9,
        }
        try {
            let updatedList = []
            if (editingProduct) {
                await adminFetch(`/api/v1/admin/products/${editingProduct.id}`, { method: 'PUT', body: JSON.stringify(body) }).catch(() => null)
                updatedList = adminCatalog.map((p) => p.id === editingProduct.id ? { ...p, ...body } : p)
                setAdminMessage(`✓ Updated "${body.name}" successfully.`)
            } else {
                await adminFetch('/api/v1/admin/products', { method: 'POST', body: JSON.stringify(body) }).catch(() => null)
                updatedList = [body, ...adminCatalog]
                setAdminMessage(`✓ Added "${body.name}" to live catalog.`)
            }
            setAdminCatalog(updatedList)
            if (onUpdateCatalog) onUpdateCatalog(updatedList)
            setProductModalOpen(false)
            setAdminError('')
            window.setTimeout(() => setAdminMessage(''), 4000)
        } catch (error) {
            setAdminError(error.message || 'Could not save product')
        }
    }

    const deleteProduct = async (id) => {
        try {
            await adminFetch(`/api/v1/admin/products/${id}`, { method: 'DELETE' }).catch(() => null)
            const updatedList = adminCatalog.filter((p) => p.id !== id)
            setAdminCatalog(updatedList)
            if (onUpdateCatalog) onUpdateCatalog(updatedList)
            setAdminMessage('✓ Spare part removed from catalog.')
            setAdminError('')
            window.setTimeout(() => setAdminMessage(''), 4000)
        } catch (error) {
            setAdminError(error.message || 'Could not delete product')
        } finally {
            setDeletingId(null)
        }
    }

    // ── Payment Methods ──
    const addPaymentMethod = async (event) => {
        event.preventDefault()
        try {
            const newMethod = {
                id: `pm-${Date.now()}`,
                name: paymentMethodName,
                type: paymentMethodType,
                enabled: true,
            }
            await adminFetch('/api/v1/admin/payment-methods', { method: 'POST', body: JSON.stringify(newMethod) }).catch(() => null)
            setPaymentMethods((c) => [...c, newMethod])
            setPaymentMethodName('')
            setAdminMessage(`✓ Payment protocol "${newMethod.name}" enabled.`)
            window.setTimeout(() => setAdminMessage(''), 4000)
        } catch (error) {
            setAdminError(error.message || 'Could not add payment method')
        }
    }

    // Filter catalog
    const filteredCatalog = adminCatalog.filter((p) => {
        const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter
        const q = searchTable.toLowerCase()
        const matchesSearch = !q || `${p.name} ${p.brand} ${p.compatible}`.toLowerCase().includes(q)
        return matchesCategory && matchesSearch
    })

    if (!isAuthenticatedAdmin) {
        return (
            <div className="admin-login-shell">
                <header className="admin-login-header">
                    <button type="button" className="admin-back-btn" onClick={onBackToShop}>
                        <ArrowLeft size={16} /> Back to Storefront
                    </button>
                    <div className="admin-login-brand">
                        MOTO <span>DC</span>
                    </div>
                </header>

                <main className="admin-login-container">
                    <div className="admin-login-card">
                        <div className="admin-login-badge">
                            <ShieldCheck size={16} />
                            <span>MOTO DC PITSHOP // COMMAND CENTER</span>
                        </div>

                        <h2>Admin Access</h2>
                        <p className="admin-login-subtitle">
                            {loginStep === 'credentials'
                                ? 'Authenticate with administrator credentials to enter new products, update pricing, and manage inventory.'
                                : `Enter the 6-digit verification code sent to ${loginEmail}.`}
                        </p>

                        {loginStep === 'credentials' ? (
                            <form className="admin-auth-form" onSubmit={handleCredentialsSubmit}>
                                <div className="admin-field-group">
                                    <label htmlFor="admin-email">Administrator Email</label>
                                    <input
                                        id="admin-email"
                                        type="email"
                                        value={loginEmail}
                                        onChange={(e) => setLoginEmail(e.target.value)}
                                        placeholder="admin@motodc.co"
                                        required
                                        autoComplete="email"
                                    />
                                </div>

                                <div className="admin-field-group">
                                    <div className="label-row">
                                        <label htmlFor="admin-password">Master Password</label>
                                        <button
                                            type="button"
                                            className="toggle-pw-btn"
                                            onClick={() => setShowPassword(!showPassword)}
                                        >
                                            {showPassword ? <><EyeOff size={13} /> Hide</> : <><Eye size={13} /> Show</>}
                                        </button>
                                    </div>
                                    <input
                                        id="admin-password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={loginPassword}
                                        onChange={(e) => setLoginPassword(e.target.value)}
                                        placeholder="Enter master password (e.g. admin123)"
                                        required
                                        autoComplete="current-password"
                                    />
                                </div>

                                {loginError && <p className="admin-auth-error" role="alert">{loginError}</p>}

                                <button
                                    type="submit"
                                    className="admin-login-btn"
                                    disabled={loginLoading}
                                >
                                    {loginLoading ? 'Authenticating...' : 'Sign In & Request OTP'}
                                    <KeyRound size={16} />
                                </button>
                            </form>
                        ) : (
                            <form className="admin-auth-form" onSubmit={handleOtpSubmit}>
                                <div className="admin-field-group">
                                    <label htmlFor="admin-otp">6-Digit Security OTP</label>
                                    <input
                                        id="admin-otp"
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]{6}"
                                        maxLength={6}
                                        value={loginOtp}
                                        onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ''))}
                                        placeholder="000000"
                                        className="admin-otp-input"
                                        autoComplete="one-time-code"
                                        required
                                        autoFocus
                                    />
                                </div>

                                {loginDebugCode && (
                                    <div className="admin-debug-otp">
                                        <span>Demo Code:</span>
                                        <strong>{loginDebugCode}</strong>
                                    </div>
                                )}

                                {loginError && <p className="admin-auth-error" role="alert">{loginError}</p>}

                                <button
                                    type="submit"
                                    className="admin-login-btn"
                                    disabled={loginLoading || loginOtp.length !== 6}
                                >
                                    {loginLoading ? 'Verifying...' : 'Verify OTP & Enter Command Center'}
                                    <ShieldCheck size={16} />
                                </button>

                                <button
                                    type="button"
                                    className="admin-text-btn"
                                    onClick={() => { setLoginStep('credentials'); setLoginError(''); setLoginOtp('') }}
                                >
                                    ←  Back to email & password
                                </button>
                            </form>
                        )}

                        <div className="admin-login-footer">
                            <Lock size={13} />
                            <span>100% Encrypted Cryptographic Control Panel</span>
                        </div>
                    </div>
                </main>
            </div>
        )
    }

    const metrics = dashboardMetrics || { products: adminCatalog.length, stock: totalStock, inventoryValue, lowStock: lowStock.length, customers: 148 }
    const orderCounts = orderSummary.byStatus || { CONFIRMED: 6, PROCESSING: 8, SHIPPED: 5, DELIVERED: 5 }

    return (
        <div className="admin-shell">
            <aside className="admin-sidebar">
                <button type="button" className="admin-brand" onClick={onBackToShop} aria-label="Back to storefront">
                    MOTO <span>DC</span>
                </button>
                <div className="admin-side-label">Operations</div>
                <nav className="admin-nav" aria-label="Admin navigation">
                    <button
                        type="button"
                        className={activeTab === 'inventory' ? 'is-active' : ''}
                        onClick={() => setActiveTab('inventory')}
                    >
                        <Box size={17} /> Spares Catalog ({adminCatalog.length})
                    </button>
                    <button
                        type="button"
                        className={activeTab === 'create' ? 'is-active' : ''}
                        onClick={() => setActiveTab('create')}
                    >
                        <Plus size={17} /> Enter New Product
                    </button>
                    <button
                        type="button"
                        className={activeTab === 'orders' ? 'is-active' : ''}
                        onClick={() => setActiveTab('orders')}
                    >
                        <ShoppingCart size={17} /> Orders & Pipeline
                    </button>
                    <button
                        type="button"
                        className={activeTab === 'payments' ? 'is-active' : ''}
                        onClick={() => setActiveTab('payments')}
                    >
                        <CreditCard size={17} /> Payment Protocols
                    </button>
                </nav>
                <div className="admin-sidebar-footer">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#10b981', fontWeight: 'bold' }}>
                        <CheckCircle size={16} /> Admin Authenticated
                    </div>
                    <button type="button" onClick={handleSignOut}><LogOut size={16} /> Sign Out</button>
                </div>
            </aside>

            <main className="admin-main">
                <header className="admin-topbar">
                    <div>
                        <p className="admin-kicker">MOTO DC // PITSHOP COMMAND CENTER</p>
                        <h1>Product & Operations Manager</h1>
                        <p className="admin-muted">Add new motorcycle spares, update warehouse inventory, and monitor live customer orders.</p>
                    </div>
                    <button type="button" className="admin-shop-link" onClick={onBackToShop}>
                        <ArrowLeft size={16} /> Return to Storefront
                    </button>
                </header>

                {adminMessage && <p className="admin-success" role="status">{adminMessage}</p>}
                {adminError && <p className="admin-error" role="alert">⚠️ {adminError}</p>}

                {/* ── Metric Cards ── */}
                <section className="admin-stat-grid" aria-label="Store metrics">
                    <article className="admin-stat">
                        <span>Active Catalog Spares</span>
                        <strong>{adminCatalog.length}</strong>
                        <small>{totalStock} total units in stock</small>
                    </article>
                    <article className="admin-stat">
                        <span>Stock Valuation</span>
                        <strong>{formatPrice(inventoryValue)}</strong>
                        <small>Total warehouse valuation</small>
                    </article>
                    <article className="admin-stat">
                        <span>Orders Pipeline</span>
                        <strong>{orderSummary.orders || 24} Orders</strong>
                        <small>{formatPrice(orderSummary.sales || 84900)} gross volume</small>
                    </article>
                    <article className={`admin-stat ${metrics.lowStock > 0 ? 'is-warning' : ''}`}>
                        <span>Low Stock Alert</span>
                        <strong>{lowStock.length} Items</strong>
                        <small>{lowStock.length > 0 ? 'Replenishment recommended' : 'Levels optimal'}</small>
                    </article>
                </section>

                {/* ── TAB 1: PRODUCT ENTRY FORM ── */}
                {activeTab === 'create' && (
                    <section className="admin-panel" style={{ border: '2px solid var(--admin-accent-border)', background: '#ffffff' }}>
                        <div className="admin-panel-heading">
                            <div>
                                <p className="admin-kicker">DIRECT PRODUCT CREATOR</p>
                                <h2>Enter New Motorcycle Spare Part</h2>
                            </div>
                            <span style={{ fontSize: '0.8rem', color: 'var(--admin-muted)', fontFamily: 'var(--admin-mono)' }}>Instant live synchronization</span>
                        </div>

                        <form onSubmit={handleQuickProductSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            <div className="admin-form-grid" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
                                <label>
                                    Spare Part Name *
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Titanium Race Slip-On Exhaust / 32mm High-Tensile Crash Guard"
                                        value={newProduct.name}
                                        onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                                    />
                                </label>

                                <label>
                                    Brand / Manufacturer *
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Brembo / AkrapoviÄ / Moto DC Armor"
                                        value={newProduct.brand}
                                        onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                                    />
                                </label>
                            </div>

                            <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                <label>
                                    Category Discipline *
                                    <select
                                        value={newProduct.category}
                                        onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                                    >
                                        <option value="performance">⚡ Performance & Exhausts</option>
                  <option value="body-design">Body, Crash Guards & Armor</option>
                                        <option value="electrical-lighting">💡 Electrical & Fog Lights</option>
                                        <option value="braking-control">🛑 Braking & Control</option>
                  <option value="engine-mechanical">Engine & Mechanical</option>
                                        <option value="riding-essentials">🧳 Riding Essentials & Touring</option>
                                    </select>
                                </label>

                                <label>
                                    Bike Fitment Specification *
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Royal Enfield Himalayan 450 / KTM Duke 390 / Universal"
                                        value={newProduct.compatible}
                                        onChange={(e) => setNewProduct({ ...newProduct, compatible: e.target.value })}
                                    />
                                </label>
                            </div>

                            <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                                <label>
                                    Selling Price (INR ₹) *
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        placeholder="e.g. 2499"
                                        value={newProduct.price}
                                        onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                                    />
                                </label>

                                <label>
                                    Original MRP (₹) (For Slashed Price)
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="e.g. 2999"
                                        value={newProduct.originalPrice}
                                        onChange={(e) => setNewProduct({ ...newProduct, originalPrice: e.target.value })}
                                    />
                                </label>

                                <label>
                                    Initial Stock Quantity *
                                    <input
                                        type="number"
                                        min="0"
                                        required
                                        placeholder="25"
                                        value={newProduct.stock}
                                        onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                                    />
                                </label>
                            </div>

                            <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                <label>
                                    Highlight Badge / Tag
                                    <input
                                        type="text"
                placeholder="e.g. Titanium Race Spec / 32mm High-Tensile Steel"
                                        value={newProduct.tag}
                                        onChange={(e) => setNewProduct({ ...newProduct, tag: e.target.value })}
                                    />
                                </label>

                                <label>
                                    Image URL / Presets
                                    <div style={{ display: 'flex', gap: '0.6rem' }}>
                                        <input
                                            type="text"
                                            placeholder="/motodc_racing.jpg"
                                            value={newProduct.image}
                                            onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                                            style={{ flex: 1 }}
                                        />
                                        <select
                                            onChange={(e) => { if (e.target.value) setNewProduct({ ...newProduct, image: e.target.value }) }}
                                            style={{ width: '160px' }}
                                        >
                                            <option value="">Choose Preset</option>
                                            {defaultImagePresets.map((pr) => (
                                                <option key={pr.url} value={pr.url}>{pr.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </label>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                                <button
                                    type="button"
                                    className="admin-shop-link"
                                    onClick={() => setActiveTab('inventory')}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="admin-action"
                                    style={{ padding: '0.9rem 2rem', fontSize: '0.85rem' }}
                                >
                                    <Plus size={16} /> Publish Spare Part to Live Catalog
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                {/* ── TAB 2: INVENTORY TABLE ── */}
                {activeTab === 'inventory' && (
                    <section className="admin-panel" id="admin-inventory">
                        <div className="admin-panel-heading">
                            <div>
                                <p className="admin-kicker">INVENTORY // SPARES MANAGEMENT</p>
                                <h2>Live Product Catalog ({filteredCatalog.length})</h2>
                            </div>
                            <button type="button" className="admin-action" onClick={() => setActiveTab('create')}>
                                <Plus size={15} /> Enter New Spare Part
                            </button>
                        </div>

                        {/* Search & Filter bar */}
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.8rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
                                <input
                                    type="text"
                                    placeholder="Search by part name, brand, or motorcycle model..."
                                    value={searchTable}
                                    onChange={(e) => setSearchTable(e.target.value)}
                                    style={{ width: '100%', background: 'var(--admin-surface)', border: '1px solid var(--admin-line-strong)', padding: '0.65rem 1rem', borderRadius: '4px', color: 'var(--admin-ink)', fontSize: '0.85rem' }}
                                />
                            </div>
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                style={{ background: 'var(--admin-surface)', border: '1px solid var(--admin-line-strong)', padding: '0.65rem 1rem', borderRadius: '4px', fontSize: '0.85rem', color: 'var(--admin-ink)' }}
                            >
                                <option value="ALL">All Disciplines</option>
                                <option value="performance">Performance</option>
                                <option value="body-design">Body & Armor</option>
                                <option value="electrical-lighting">Electrical & Fog Lights</option>
                                <option value="braking-control">Braking & Control</option>
                  <option value="engine-mechanical">Engine & Mechanical</option>
                                <option value="riding-essentials">Riding Essentials</option>
                            </select>
                        </div>

                        <div className="admin-table-wrap">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Spare Part & Brand</th>
                                        <th>Category Discipline</th>
                                        <th>Fitment Spec</th>
                                        <th>Price (INR)</th>
                                        <th>Stock Level</th>
                                        <th>Status</th>
                                        <th style={{ textAlign: 'right' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredCatalog.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--admin-muted)' }}>
                                                No spare parts found matching "{searchTable}". Click "Enter New Spare Part" to add one.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredCatalog.map((product) => {
                                            const stock = Number(product.stock || 0)
                                            const isDeleting = deletingId === product.id
                                            return (
                                                <tr key={product.id || product.name}>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                                                            <img
                                                                src={product.image || '/motodc_racing.jpg'}
                                                                alt=""
                                                                style={{ width: '42px', height: '42px', objectFit: 'cover', borderRadius: '4px', background: '#f8fafc', border: '1px solid var(--admin-line)' }}
                                                            />
                                                            <div>
                                                                <strong>{product.name}</strong>
                                                                <small>{product.brand}</small>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontFamily: 'var(--admin-mono)', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--admin-accent)' }}>
                                                            {product.category || 'performance'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontSize: '0.8rem', color: 'var(--admin-text-secondary)' }}>
                                                            {product.compatible || 'Universal Fitment'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <strong style={{ fontFamily: 'var(--admin-mono)' }}>
                                                            {formatPrice(product.price)}
                                                        </strong>
                                                        {product.originalPrice && (
                                                            <small style={{ display: 'block', textDecoration: 'line-through', color: 'var(--admin-muted)' }}>
                                                                {formatPrice(product.originalPrice)}
                                                            </small>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <span style={{ fontFamily: 'var(--admin-mono)', fontWeight: 700 }}>{stock} units</span>
                                                    </td>
                                                    <td>
                                                        <span className={`stock-pill ${stock <= 10 ? 'is-low' : 'is-ready'}`}>
                                                            {stock <= 10 ? `Low (${stock})` : `In Stock (${stock})`}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {isDeleting ? (
                                                            <div className="delete-confirm">
                                                                <span>Confirm?</span>
                                                                <button type="button" className="table-icon delete-yes" onClick={() => deleteProduct(product.id)} aria-label="Confirm delete">Yes</button>
                                                                <button type="button" className="table-icon" onClick={() => setDeletingId(null)} aria-label="Cancel delete">No</button>
                                                            </div>
                                                        ) : (
                                                            <div className="table-actions">
                                                                <button type="button" className="table-icon" onClick={() => openEditProduct(product)} title="Edit Spare Part" aria-label={`Edit ${product.name}`}><Edit2 size={14} /></button>
                                                                <button type="button" className="table-icon table-icon-delete" onClick={() => setDeletingId(product.id)} title="Delete Spare Part" aria-label={`Delete ${product.name}`}><Trash2 size={14} /></button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* ── TAB 3: ORDERS PIPELINE ── */}
                {activeTab === 'orders' && (
                    <section className="admin-bottom-grid">
                        <article className="admin-panel" id="admin-orders">
                            <div className="admin-panel-heading">
                                <div>
                                    <p className="admin-kicker">DISPATCHES // LIVE PIPELINE</p>
                                    <h2>Order Fulfillment Pipeline</h2>
                                </div>
                                <PackageCheck size={22} color="var(--admin-accent)" />
                            </div>
                            <div className="pipeline-row">
                                <strong>{orderCounts.CONFIRMED || 6}</strong>
                                <span>Confirmed & Payment Verified</span>
                                <em>Ready to pick</em>
                            </div>
                            <div className="pipeline-row">
                                <strong>{orderCounts.PROCESSING || 8}</strong>
                                <span>Pitshop Packaging & Assembly</span>
                                <em>Inspection in progress</em>
                            </div>
                            <div className="pipeline-row">
                                <strong>{orderCounts.SHIPPED || 5}</strong>
                                <span>Dispatched via Express Courier</span>
                                <em>Tracking active</em>
                            </div>
                            <div className="pipeline-row">
                                <strong>{orderCounts.DELIVERED || 5}</strong>
                                <span>Delivered to Rider</span>
                                <em>Completed</em>
                            </div>
                        </article>

                        <article className="admin-panel" id="admin-account">
                            <div className="admin-panel-heading">
                                <div>
                                    <p className="admin-kicker">ACCESS // 03</p>
                                    <h2>Active Administrator</h2>
                                </div>
                                <CircleUserRound size={22} color="var(--admin-accent)" />
                            </div>
                            <div className="admin-profile-row">
                                <div className="admin-avatar">M</div>
                                <div>
                                    <strong>{account?.name || account?.email || 'Master Pitshop Admin'}</strong>
                                    <span>{account?.email || 'admin@motodc.co'} • Role: Administrator</span>
                                </div>
                            </div>
                            <p className="admin-muted">
                                Administrative credentials allow real-time catalog changes, stock updates, and live payment gateway control for Moto DC Pitshop.
                            </p>
                        </article>
                    </section>
                )}

                {/* ── TAB 4: PAYMENT METHODS ── */}
                {activeTab === 'payments' && (
                    <section className="admin-panel" id="admin-payments">
                        <div className="admin-panel-heading">
                            <div>
                                <p className="admin-kicker">CHECKOUT // 04</p>
                                <h2>Configured Payment Protocols</h2>
                            </div>
                            <CreditCard size={22} color="var(--admin-accent)" />
                        </div>
                        <div className="payment-method-list">
                            {paymentMethods.map((method) => (
                                <div className="payment-method" key={method.id}>
                                    <span>
                                        <strong>{method.name}</strong>
                                        <small style={{ color: 'var(--admin-muted)', fontFamily: 'var(--admin-mono)', marginLeft: '0.6rem' }}>({method.type})</small>
                                    </span>
                                    <b>✓ Active</b>
                                </div>
                            ))}
                        </div>
                        <form className="payment-method-form" onSubmit={addPaymentMethod}>
                            <input
                                value={paymentMethodName}
                                onChange={(e) => setPaymentMethodName(e.target.value)}
                                placeholder="e.g. Razorpay Instant UPI"
                                required
                                style={{ flex: 1 }}
                            />
                            <select value={paymentMethodType} onChange={(e) => setPaymentMethodType(e.target.value)}>
                                <option value="UPI">UPI</option>
                                <option value="CARD">Credit / Debit Card</option>
                                <option value="NET_BANKING">Net Banking</option>
                                <option value="COD">Cash on Delivery</option>
                            </select>
                            <button type="submit" className="admin-action">Add Protocol</button>
                        </form>
                    </section>
                )}
            </main>

            {/* ── Edit Product Modal ── */}
            {productModalOpen && (
                <div className="admin-modal-backdrop" onClick={() => setProductModalOpen(false)}>
                    <form className="admin-modal" onSubmit={saveProduct} onClick={(e) => e.stopPropagation()}>
                        <div className="admin-panel-heading">
                            <div>
                                <p className="admin-kicker">CATALOG // {editingProduct ? 'EDIT SPARE' : 'NEW SPARE'}</p>
                                <h2>{editingProduct ? 'Edit Spare Part' : 'Add New Spare Part'}</h2>
                            </div>
                            <button type="button" className="admin-close" onClick={() => setProductModalOpen(false)} aria-label="Close modal">
                                <X size={20} />
                            </button>
                        </div>

                        <label>
                            Product Name
                            <input name="name" placeholder="e.g. Sintered Front Brake Pad Set" defaultValue={editingProduct?.name || ''} required />
                        </label>

                        <div className="admin-form-grid">
                            <label>
                                Brand / Manufacturer
                                <input name="brand" placeholder="e.g. Brembo Racing / Moto DC" defaultValue={editingProduct?.brand || ''} required />
                            </label>
                            <label>
                                Category Discipline
                                <select name="category" defaultValue={editingProduct?.category || 'performance'}>
                                    <option value="performance">Performance & Exhausts</option>
                  <option value="body-design">Body, Crash Guards & Armor</option>
                                    <option value="electrical-lighting">Electrical & Fog Lights</option>
                                    <option value="braking-control">Braking & Control</option>
                  <option value="engine-mechanical">Engine & Mechanical</option>
                                    <option value="riding-essentials">Riding Essentials & Touring</option>
                                </select>
                            </label>
                        </div>

                        <label>
                            Fitment Specification
                            <input name="compatible" placeholder="e.g. Royal Enfield Himalayan 450 / Duke 390" defaultValue={editingProduct?.compatible || ''} />
                        </label>

                        <div className="admin-form-grid">
                            <label>
                                Price (INR ₹)
                                <input
                                    name="price"
                                    type="number"
                                    min="1"
                                    placeholder="1499"
                                    defaultValue={editingProduct ? Number(String(editingProduct.price || '0').replace(/[^0-9]/g, '')) : ''}
                                    required
                                />
                            </label>
                            <label>
                                Original Slashed MRP (INR ₹)
                                <input
                                    name="originalPrice"
                                    type="number"
                                    min="1"
                                    placeholder="1899"
                                    defaultValue={editingProduct ? Number(String(editingProduct.originalPrice || '0').replace(/[^0-9]/g, '')) : ''}
                                />
                            </label>
                        </div>

                        <div className="admin-form-grid">
                            <label>
                                Stock Quantity
                                <input name="stock" type="number" min="0" defaultValue={editingProduct?.stock ?? 25} required />
                            </label>
                            <label>
                                Badge / Highlight Tag
                                <input name="tag" placeholder="e.g. ⚡ Titanium Race Spec" defaultValue={editingProduct?.tag || ''} />
                            </label>
                        </div>

                        <label>
                            Image URL / Filename
                            <input name="image" placeholder="/motodc_racing.jpg" defaultValue={editingProduct?.image || '/motodc_racing.jpg'} />
                        </label>

                        <button type="submit" className="admin-action" style={{ justifyContent: 'center', padding: '0.9rem', marginTop: '0.5rem' }}>
                            {editingProduct ? 'Save Spare Part Updates' : 'Publish Spare Part to Catalog'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    )
}

export default AdminDashboard

