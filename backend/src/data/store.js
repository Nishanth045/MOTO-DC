export const products = [
    { id: 'prod_apex-carbon',       brand: 'Brembo Racing / Moto DC',    name: 'Sintered Front Brake Pad Set',   category: 'brake-pads',       price: 1299, currency: 'INR', stock: 30, image: 'Commuter_Front_Brake_Pad_Set.jpg', tag: 'Best seller', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Yamaha', model: 'R15 V4' }, { company: 'KTM', model: 'Duke 390' }, { company: 'Honda', model: 'Shine' }] },
    { id: 'prod_titanium-exhaust',  brand: 'DID Heavy Duty',  name: 'X-Ring Brass Chain & Sprocket Kit',  category: 'chain-sprocket',       price: 3499, currency: 'INR', stock: 18, image: 'standard_chain_&_sprocket_kit.jpg', tag: 'High endurance', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Royal Enfield', model: 'Interceptor 650' }, { company: 'Yamaha', model: 'R15 V4' }] },
    { id: 'prod_gp-suit',           brand: 'NGK Spark Plugs',    name: 'Iridium IX Premium Spark Plug',         category: 'engine-parts',       price: 799,  currency: 'INR', stock: 3,  image: 'universal_clutch_cable.jpg', tag: 'Limited run', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Honda', model: 'Shine' }, { company: 'Honda', model: 'SP 125' }, { company: 'Hero', model: 'Splendor Plus' }] },
    { id: 'prod-front-brake-pads',  brand: 'K&N Engineering',    name: 'High-Flow Performance Air Filter',            category: 'air-filters',       price: 2799,  currency: 'INR', stock: 28, image: 'commuter_air_filter.jpg', tag: 'Daily essential', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Honda', model: 'Shine' }, { company: 'Yamaha', model: 'R15 V4' }, { company: 'Royal Enfield', model: 'Classic 350' }, { company: 'KTM', model: 'Duke 390' }] },
    { id: 'prod-chain-sprocket-kit',brand: 'Motul 7100', name: '10W40 Fully Synthetic Engine Oil',              category: 'oil-filters',       price: 899,  currency: 'INR', stock: 36, image: 'engine_oil_filter.jpg', tag: 'Workshop choice', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Hero', model: 'Splendor Plus' }, { company: 'Honda', model: 'Shine' }] },
    { id: 'prod-alloy-brake-levers',brand: 'Rizoma / Generic',  name: 'CNC Machined Bar-End Mirrors',   category: 'accessories',   price: 1499,  currency: 'INR', stock: 22, image: 'Universal_Rear_View_Mirrors.jpg', tag: 'Budget upgrade', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'TVS', model: 'Apache RTR 160' }, { company: 'Yamaha', model: 'R15 V4' }] },
    { id: 'prod-led-indicators',    brand: 'NightEye / OSRAM',  name: 'H4 LED Headlamp Conversion Kit',             category: 'lighting',   price: 1299, currency: 'INR', stock: 25, image: 'LED_Headlamp_Bulb.jpg', tag: 'High lumen', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Honda', model: 'Shine' }, { company: 'Royal Enfield', model: 'Classic 350' }, { company: 'Hero', model: 'Splendor Plus' }] },
    { id: 'prod-air-filter',        brand: 'Ohlins Replica',    name: 'Adjustable Rear Monoshock',  category: 'suspension',          price: 15599,  currency: 'INR', stock: 32, image: 'Tubeless_Puncture_Repair_Kit.jpg', tag: 'Emergency essential', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'KTM', model: 'Duke 390' }, { company: 'Yamaha', model: 'R15 V4' }] },
    { id: 'prod-slipon-exhaust',    brand: 'Akrapovič Spec',    name: 'Titanium Slip-On Performance Exhaust', category: 'exhaust',  price: 9499,   currency: 'INR', stock: 12, image: 'motodc_racing.jpg', tag: 'Race Spec', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'KTM', model: 'Duke 390' }, { company: 'Yamaha', model: 'R15 V4' }, { company: 'Honda', model: 'CB350' }] },
    { id: 'prod-clutch-plates',     brand: 'FCC Japan Atelier',  name: 'Heavy-Duty Kevlar Clutch Plate Set',  category: 'clutch-parts', price: 1899, currency: 'INR', stock: 20, image: 'universal_clutch_cable.jpg', tag: 'Direct Fit', isDeleted: false, deletedAt: null, compatibleBikes: [{ company: 'Honda', model: 'Shine' }, { company: 'Yamaha', model: 'R15 V4' }, { company: 'Bajaj', model: 'Pulsar 150' }] },
]

export const carts = new Map()
export const wishlist = new Map()
export const users = new Map()
export const orders = new Map()
export const addresses = new Map()
export const payments = new Map()
export const paymentMethods = new Map([
    ['cod', { id: 'cod', name: 'Cash on Delivery', type: 'COD', enabled: true }],
    ['upi', { id: 'upi', name: 'UPI', type: 'UPI', enabled: true }],
])
export const reviews = new Map()
export const coupons = new Map()
export const bikeBrands = [
    {
        id: "honda",
        name: "Honda",
        logo: "https://logo.clearbit.com/honda.com",
        models: [
            { id: "shine", name: "Shine", image: "/assets/hero.png" },
            { id: "sp125", name: "SP 125", image: "/assets/hero.png" },
            { id: "unicorn", name: "Unicorn", image: "/assets/hero.png" },
            { id: "activa6g", name: "Activa 6G", image: "/assets/hero.png" },
            { id: "cb350", name: "CB350", image: "/assets/hero.png" }
        ]
    },
    {
        id: "hero",
        name: "Hero",
        logo: "https://logo.clearbit.com/heromotocorp.com",
        models: [
            { id: "splendor-plus", name: "Splendor Plus", image: "/assets/hero.png" },
            { id: "glamour", name: "Glamour", image: "/assets/hero.png" },
            { id: "xtreme125r", name: "Xtreme 125R", image: "/assets/hero.png" },
            { id: "xpulse2004v", name: "Xpulse 200 4V", image: "/assets/hero.png" }
        ]
    },
    {
        id: "tvs",
        name: "TVS",
        logo: "https://logo.clearbit.com/tvsmotor.com",
        models: [
            { id: "raider", name: "Raider", image: "/assets/hero.png" },
            { id: "apache160", name: "Apache RTR 160", image: "/assets/hero.png" },
            { id: "ronin", name: "Ronin", image: "/assets/hero.png" },
            { id: "jupiter125", name: "Jupiter 125", image: "/assets/hero.png" }
        ]
    },
    {
        id: "bajaj",
        name: "Bajaj",
        logo: "https://logo.clearbit.com/bajajauto.com",
        models: [
            { id: "pulsar150", name: "Pulsar 150", image: "/assets/hero.png" },
            { id: "pulsarns200", name: "Pulsar NS200", image: "/assets/hero.png" },
            { id: "dominar400", name: "Dominar 400", image: "/assets/hero.png" },
            { id: "chetak", name: "Chetak", image: "/assets/hero.png" }
        ]
    },
    {
        id: "yamaha",
        name: "Yamaha",
        logo: "https://logo.clearbit.com/yamaha-motor.com",
        models: [
            { id: "mt15", name: "MT-15", image: "/assets/hero.png" },
            { id: "r15v4", name: "R15 V4", image: "/assets/hero.png" },
            { id: "fzx", name: "FZ-X", image: "/assets/hero.png" },
            { id: "aerox155", name: "Aerox 155", image: "/assets/hero.png" }
        ]
    },
    {
        id: "royal-enfield",
        name: "Royal Enfield",
        logo: "https://logo.clearbit.com/royalenfield.com",
        models: [
            { id: "classic350", name: "Classic 350", image: "/assets/hero.png" },
            { id: "hunter350", name: "Hunter 350", image: "/assets/hero.png" },
            { id: "himalayan450", name: "Himalayan 450", image: "/assets/hero.png" },
            { id: "interceptor650", name: "Interceptor 650", image: "/assets/hero.png" }
        ]
    }
]
export const otpChallenges = new Map()
export const emailOtpChallenges = new Map()
export const refreshTokens = new Map()
export const inventoryTransactions = []
export const adminAuditLogs = []
export const storeSettings = new Map([
    ['general', {
        storeName: 'Moto DC Pitshop',
        supportEmail: 'support@motodc.co',
        currency: 'INR',
        freeShippingThreshold: 3000,
        shippingFee: 150,
        taxRatePercent: 18,
        maintenanceMode: false,
        twoFactorAuth: true,
    }],
])
