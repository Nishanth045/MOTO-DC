/**
 * db.service.js — Primary data-access layer
 *
 * Uses PostgreSQL via Prisma when USE_DATABASE=true and DATABASE_URL is configured.
 * Uses in-memory test store ONLY when USE_DATABASE=false or during `node --test`.
 */

import crypto from 'node:crypto'
import { getPrisma } from '../data/prisma.js'
import {
    products as memProducts,
    orders as memOrders,
    users as memUsers,
    payments as memPayments,
    reviews as memReviews,
    coupons as memCoupons,
    paymentMethods as memPaymentMethods,
    inventoryTransactions as memInventoryTx,
    storeSettings as memSettings,
} from '../data/store.js'
import { partCategories } from '../../../src/data/bikeData.js'
import { HERO_SLIDES, HERO_SLIDE_IDS, mergeHeroSlides } from '../../../src/data/heroSlides.js'

// getPrisma returns null only for intentional offline/test mode. Propagate
// connection failures so a production outage never activates the demo catalog.
const prismaOrNull = getPrisma

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

function parsePagination(page, limit) {
    const p = Math.max(1, parseInt(page, 10) || 1)
    const l = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(limit, 10) || DEFAULT_PAGE_SIZE))
    return { page: p, limit: l, skip: (p - 1) * l }
}

function slugify(input) {
    return String(input || 'product')
        .toLowerCase()
        .replace(/['’`]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64)
}

function normalizeFitmentToken(val) {
    return String(val || '')
        .toLowerCase()
        .replace(/['’`]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
}

function matchesYearConstraint(entry, year) {
    if (!year) return true
    const targetYear = String(year).trim()
    const targetNum = Number(targetYear)

    if (entry.year !== undefined && entry.year !== null && entry.year !== '') {
        return String(entry.year).trim() === targetYear
    }
    if (Array.isArray(entry.years) && entry.years.length > 0) {
        return entry.years.some((y) => {
            const str = String(y).trim()
            const rangeMatch = str.match(/^(\d{4})\s*-\s*(\d{4})$/)
            if (rangeMatch && !Number.isNaN(targetNum)) {
                return targetNum >= Number(rangeMatch[1]) && targetNum <= Number(rangeMatch[2])
            }
            return str === targetYear
        })
    }
    if (typeof entry.yearFrom === 'number' || typeof entry.yearTo === 'number') {
        if (Number.isNaN(targetNum)) return false
        const from = typeof entry.yearFrom === 'number' ? entry.yearFrom : -Infinity
        const to = typeof entry.yearTo === 'number' ? entry.yearTo : Infinity
        return targetNum >= from && targetNum <= to
    }
    return true
}

function matchesVariantConstraint(entry, variant) {
    if (!variant) return true
    const targetVariant = normalizeFitmentToken(variant)
    if (entry.variant) {
        return normalizeFitmentToken(entry.variant) === targetVariant
    }
    if (Array.isArray(entry.variants) && entry.variants.length > 0) {
        return entry.variants.some((v) => normalizeFitmentToken(v) === targetVariant)
    }
    return true
}

function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const SEARCH_ALIAS_RULES = [
    {
        triggers: ['air filter', 'air filters', 'air-filter', 'air cleaner'],
        categories: ['air-filters'],
        keywords: ['air filter', 'filter element', 'air cleaner'],
    },
    {
        triggers: ['oil filter', 'oil filters', 'oil-filter'],
        categories: ['oil-filters'],
        keywords: ['oil filter'],
    },
    {
        triggers: ['headlight', 'head light', 'headlamp', 'head lamp', 'fog light', 'aux light', 'tail light', 'indicator', 'drl', 'led light'],
        categories: ['lighting'],
        keywords: ['headlight', 'headlamp', 'light', 'led', 'fog', 'aux', 'drl'],
    },
    {
        triggers: ['tyre', 'tyres', 'tire', 'tires', 'tubeless', 'front tyre', 'rear tyre'],
        categories: ['tyres'],
        keywords: ['tyre', 'tire', 'tubeless'],
    },
    {
        triggers: ['helmet', 'helmets', 'full face', 'open face', 'modular helmet'],
        categories: ['helmets'],
        keywords: ['helmet', 'full face', 'open face', 'modular', 'ece', 'isi'],
    },
    {
        triggers: ['brake pad', 'brake pads', 'brake shoe', 'brakes', 'caliper'],
        categories: ['brake-pads'],
        keywords: ['brake pad', 'brake shoe', 'brake'],
    },
    {
        triggers: ['chain sprocket', 'chain kit', 'sprocket', 'chain'],
        categories: ['chain-sprocket'],
        keywords: ['chain', 'sprocket'],
    },
    {
        triggers: ['clutch plate', 'clutch plates', 'clutch'],
        categories: ['clutch-parts'],
        keywords: ['clutch'],
    },
    {
        triggers: ['engine parts', 'engine part', 'piston', 'gasket', 'timing chain', 'cam', 'valve'],
        categories: ['engine-parts'],
        keywords: ['engine', 'piston', 'gasket', 'timing', 'valve'],
    },
    {
        triggers: ['electrical', 'spark plug', 'battery', 'stator', 'rectifier', 'relay'],
        categories: ['electrical-parts'],
        keywords: ['spark plug', 'battery', 'stator', 'rectifier', 'electrical'],
    },
    {
        triggers: ['exhaust', 'silencer', 'muffler'],
        categories: ['exhaust'],
        keywords: ['exhaust', 'silencer', 'muffler'],
    },
    {
        triggers: ['suspension', 'fork seal', 'shock absorber', 'monoshock'],
        categories: ['suspension'],
        keywords: ['suspension', 'shock', 'fork'],
    },
    {
        triggers: ['accessories', 'mirror', 'mirrors', 'crash guard', 'saddle stay'],
        categories: ['accessories'],
        keywords: ['mirror', 'guard', 'accessories', 'rack'],
    },
]

function normalizeProductVariants(rawVariants = []) {
    if (!Array.isArray(rawVariants)) return []
    return rawVariants.map((v) => ({
        id: v.id || `var_${crypto.randomUUID()}`,
        productId: v.productId || null,
        sku: v.sku ? String(v.sku).trim() : null,
        label: String(v.label || v.title || 'Default').trim(),
        optionName: String(v.optionName || 'Option').trim(),
        attributes: v.attributes && typeof v.attributes === 'object' ? v.attributes : {},
        price: Number(v.price ?? 0),
        stock: Number(v.stock ?? 0),
        isDefault: Boolean(v.isDefault),
        status: v.status || 'ACTIVE',
    }))
}

function serializeDbProduct(p) {
    if (!p) return null
    const compatibleBikes = Array.isArray(p.fitments)
        ? p.fitments.map((f) => ({
            fitmentId: f.id,
            bikeModelId: f.bikeModelId,
            company: f.bikeModel?.brand?.name || '',
            brandSlug: f.bikeModel?.brand?.slug || '',
            model: f.bikeModel?.name || '',
            modelSlug: f.bikeModel?.slug || '',
            yearFrom: f.yearFrom,
            yearTo: f.yearTo,
            variant: f.variant || '',
            notes: f.notes || '',
        }))
        : []

    const variants = normalizeProductVariants(p.variants).map((v) => ({
        ...v,
        productId: v.productId || p.id,
    }))
    const activeVariants = variants.filter((v) => v.status === 'ACTIVE')
    const hasVariants = variants.length > 0
    const effectivePrice = activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.price))
        : Number(p.price)
    const effectiveStock = hasVariants
        ? activeVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
        : Number(p.stock || 0)

    return {
        id: p.id,
        slug: p.slug,
        sku: p.sku || null,
        name: p.name,
        brand: p.brand,
        description: p.description || '',
        price: effectivePrice,
        currency: p.currency || 'INR',
        stock: effectiveStock,
        lowStockThreshold: p.lowStockThreshold ?? 5,
        status: p.status || 'ACTIVE',
        fitmentType: p.fitmentType || 'VEHICLE_SPECIFIC',
        attributes: p.attributes && typeof p.attributes === 'object' ? p.attributes : {},
        image: p.image || p.images?.[0]?.url || (p.category?.slug ? `/images/categories/${p.category.slug}.webp` : ''),
        images: p.images || [],
        tag: p.tag || null,
        category: p.category?.slug || p.category || null,
        categoryId: p.categoryId || null,
        categoryName: p.category?.name || null,
        compatibleBikes,
        variants,
        isDeleted: Boolean(p.isDeleted),
        deletedAt: p.deletedAt || null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
    }
}

function normalizeMemProduct(p) {
    if (!p) return null
    const variants = normalizeProductVariants(p.variants).map((v) => ({
        ...v,
        productId: v.productId || p.id,
    }))
    if (variants.length === 0) return { ...p, variants: [] }
    const activeVariants = variants.filter((v) => v.status === 'ACTIVE')
    const effectivePrice = activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.price))
        : Number(p.price)
    const effectiveStock = activeVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
    return {
        ...p,
        price: effectivePrice,
        stock: effectiveStock,
        variants,
    }
}

function normalizeAttributes(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
    const out = {}
    for (const [key, value] of Object.entries(input)) {
        if (value === undefined || value === null || value === '') continue
        if (Array.isArray(value)) {
            const items = value.map((v) => String(v).trim()).filter(Boolean)
            if (items.length > 0) out[key] = items
        } else {
            const trimmed = String(value).trim()
            if (trimmed) out[key] = trimmed
        }
    }
    return out
}

function matchesAttributesWithContext(product, mergedAttrs, filters, variantLabel = '') {
    const attrs = mergedAttrs && typeof mergedAttrs === 'object' ? mergedAttrs : {}
    if (filters.helmetSize) {
        const target = String(filters.helmetSize).trim().toUpperCase()
        const single = String(attrs.helmetSize || '').trim().toUpperCase()
        const labelUpper = String(variantLabel || '').trim().toUpperCase()
        const list = Array.isArray(attrs.sizes) ? attrs.sizes.map((s) => String(s).trim().toUpperCase()) : []
        if (single !== target && !list.includes(target) && labelUpper !== target) return false
    }
    if (filters.helmetType) {
        if (!String(attrs.helmetType || '').toLowerCase().includes(String(filters.helmetType).trim().toLowerCase())) {
            return false
        }
    }
    if (filters.tyreSize) {
        const needle = String(filters.tyreSize).replace(/\s+/g, '').toLowerCase()
        const attrVal = String(attrs.tyreSize || '').replace(/\s+/g, '').toLowerCase()
        const labelCompact = String(variantLabel || '').replace(/\s+/g, '').toLowerCase()
        const textHay = `${product.name || ''} ${product.sku || ''}`.replace(/\s+/g, '').toLowerCase()
        const boundaryRegex = new RegExp(`(^|[^a-z0-9/])${escapeRegExp(needle)}([^a-z0-9/]|$)`, 'i')
        if (
            attrVal !== needle &&
            labelCompact !== needle &&
            !boundaryRegex.test(textHay)
        ) {
            return false
        }
    }
    if (filters.tyrePosition) {
        if (!String(attrs.tyrePosition || '').toLowerCase().includes(String(filters.tyrePosition).trim().toLowerCase())) {
            return false
        }
    }
    if (filters.tubeType) {
        if (!String(attrs.tubeType || '').toLowerCase().includes(String(filters.tubeType).trim().toLowerCase())) {
            return false
        }
    }
    if (filters.lightType) {
        if (!String(attrs.lightType || '').toLowerCase().includes(String(filters.lightType).trim().toLowerCase())) {
            return false
        }
    }
    if (filters.partType) {
        if (!String(attrs.partType || '').toLowerCase().includes(String(filters.partType).trim().toLowerCase())) {
            return false
        }
    }
    return true
}

function matchesProductFilters(product, filters) {
    const { inStock, minPrice, maxPrice, ...attrFilters } = filters
    const minNum = minPrice !== undefined && minPrice !== '' && Number.isFinite(Number(minPrice)) ? Number(minPrice) : null
    const maxNum = maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice)) ? Number(maxPrice) : null
    const wantInStock = inStock === true || inStock === 'true'
    const wantOutOfStock = inStock === false || inStock === 'false'
    const hasAnyAttrFilter = Object.values(attrFilters).some((v) => v !== undefined && v !== null && v !== '')

    if (!wantInStock && !wantOutOfStock && minNum === null && maxNum === null && !hasAnyAttrFilter) {
        return true
    }

    const variants = Array.isArray(product.variants) ? product.variants.filter((v) => (v.status || 'ACTIVE') === 'ACTIVE') : []
    if (variants.length > 0) {
        return variants.some((v) => {
            const vStock = Number(v.stock || 0)
            const vPrice = Number(v.price ?? product.price ?? 0)
            if (wantInStock && vStock <= 0) return false
            if (wantOutOfStock && vStock > 0) return false
            if (minNum !== null && vPrice < minNum) return false
            if (maxNum !== null && vPrice > maxNum) return false
            const mergedAttrs = { ...(product.attributes || {}), ...(v.attributes || {}) }
            return matchesAttributesWithContext(product, mergedAttrs, attrFilters, v.label || '')
        })
    }

    const stockNum = Number(product.stock || 0)
    const numericPrice = Number(product.price || 0)
    if (wantInStock && stockNum <= 0) return false
    if (wantOutOfStock && stockNum > 0) return false
    if (minNum !== null && numericPrice < minNum) return false
    if (maxNum !== null && numericPrice > maxNum) return false
    return matchesAttributesWithContext(product, product.attributes || {}, attrFilters, '')
}

function scoreSearchMatch(product, rawSearch) {
    if (!rawSearch || !String(rawSearch).trim()) return 1
    const q = String(rawSearch).trim().toLowerCase()
    const qCompact = q.replace(/\s+/g, '')
    const tokens = q.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean)

    const nameLower = String(product.name || '').trim().toLowerCase()
    const brandLower = String(product.brand || '').trim().toLowerCase()
    const categorySlug = String(product.category || product.categoryId || '').trim().toLowerCase()
    const categoryName = String(product.categoryName || '').trim().toLowerCase()
    const descLower = String(product.description || '').trim().toLowerCase()
    const variants = Array.isArray(product.variants) ? product.variants.filter((v) => v.status === 'ACTIVE') : []

    const skus = [product.sku, ...variants.map((v) => v.sku)].filter(Boolean).map((s) => String(s).trim().toLowerCase())
    const tyreSizes = [
        product.attributes?.tyreSize,
        ...variants.map((v) => v.attributes?.tyreSize || (/\d{2,3}\/\d{2,3}/.test(String(v.label || '')) ? v.label : '')),
    ]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase())
    const variantLabels = variants.map((v) => String(v.label || '').trim().toLowerCase()).filter(Boolean)
    const variantText = variants
        .map((v) => `${v.label || ''} ${v.sku || ''} ${JSON.stringify(v.attributes || {})}`)
        .join(' ')
        .toLowerCase()
    const attrText = product.attributes ? JSON.stringify(product.attributes).toLowerCase() : ''

    if (nameLower === q) return 1000
    if (skus.some((s) => s === q || s.replace(/\s+/g, '') === qCompact)) return 980
    if (tyreSizes.some((ts) => ts === q || ts.replace(/\s+/g, '') === qCompact)) return 960

    const exactTokenPattern = new RegExp(`(^|[^a-z0-9/])${escapeRegExp(qCompact)}([^a-z0-9/]|$)`, 'i')
    if (exactTokenPattern.test(nameLower.replace(/\s+/g, ''))) return 880
    if (nameLower.startsWith(q)) return 800
    if (nameLower.includes(q)) return 700
    if (skus.some((s) => s.includes(q)) || variantLabels.some((l) => l === q)) return 620
    if (exactTokenPattern.test(`${variantText} ${attrText}`.replace(/\s+/g, ''))) return 580

    const matchingAliases = SEARCH_ALIAS_RULES.filter((rule) =>
        rule.triggers.some((t) => q === t || q.includes(t) || t.includes(q))
    )
    for (const rule of matchingAliases) {
        if (rule.categories.includes(categorySlug)) return 460
        if (rule.keywords.some((kw) => nameLower.includes(kw) || attrText.includes(kw))) return 420
    }

    const fullHay = `${nameLower} ${brandLower} ${skus.join(' ')} ${categorySlug} ${categoryName} ${descLower} ${attrText} ${variantText}`
    if (fullHay.includes(q)) return 300

    if (tokens.length > 0 && tokens.every((tok) => fullHay.includes(tok))) {
        const nameAndCat = `${nameLower} ${brandLower} ${categorySlug} ${categoryName}`
        const allInPrimary = tokens.every((tok) => nameAndCat.includes(tok))
        return allInPrimary ? 340 : 180
    }

    return 0
}

const PRODUCT_INCLUDE = {
    category: true,
    images: { orderBy: { sortOrder: 'asc' } },
    variants: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] },
    fitments: {
        include: {
            bikeModel: { include: { brand: true } },
        },
    },
}

// ─── products ─────────────────────────────────────────────────────────────────

export async function dbGetProducts({
    category,
    company,
    model,
    year,
    variant,
    productBrand,
    helmetSize,
    helmetType,
    tyreSize,
    tyrePosition,
    tubeType,
    lightType,
    partType,
    fitmentMode,
    search,
    status,
    sort,
    inStock,
    minPrice,
    maxPrice,
    page,
    limit,
} = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = { isDeleted: false }
        if (status && status !== 'ALL') {
            where.status = status
        } else if (!status) {
            // By default return ACTIVE products on public catalog
            where.status = 'ACTIVE'
        }

        if (category) {
            where.category = {
                OR: [{ slug: category }, { id: category }],
            }
        }

        if (productBrand) {
            where.brand = { contains: String(productBrand).trim(), mode: 'insensitive' }
        }

        if (fitmentMode === 'universal') {
            where.AND = where.AND || []
            where.AND.push({ fitmentType: 'UNIVERSAL' })
        } else if (fitmentMode === 'compatible') {
            where.AND = where.AND || []
            where.AND.push({
                fitmentType: { not: 'UNIVERSAL' },
                fitments: { some: {} },
            })
        }

        if (company || model || year || variant) {
            let matchedModelIds = null
            if (company || model) {
                const allBikeModels = await prisma.bikeModel.findMany({
                    include: { brand: true },
                })
                const reqCompanyTok = company ? normalizeFitmentToken(company) : ''
                const reqModelTok = model ? normalizeFitmentToken(model) : ''
                const reqCompanyRaw = company ? String(company).trim().toLowerCase() : ''
                const reqModelRaw = model ? String(model).trim().toLowerCase() : ''

                matchedModelIds = allBikeModels
                    .filter((bm) => {
                        const brandMatch = !company || (
                            normalizeFitmentToken(bm.brand?.name) === reqCompanyTok ||
                            normalizeFitmentToken(bm.brand?.slug) === reqCompanyTok ||
                            String(bm.brand?.slug || '').toLowerCase() === reqCompanyRaw ||
                            String(bm.brandId || '').toLowerCase() === reqCompanyRaw
                        )
                        const modelMatch = !model || (
                            normalizeFitmentToken(bm.name) === reqModelTok ||
                            normalizeFitmentToken(bm.slug) === reqModelTok ||
                            String(bm.slug || '').toLowerCase() === reqModelRaw ||
                            String(bm.id || '').toLowerCase() === reqModelRaw
                        )
                        return brandMatch && modelMatch
                    })
                    .map((bm) => bm.id)
            }

            const fitmentWhere = {
                ...(matchedModelIds ? { bikeModelId: { in: matchedModelIds } } : {}),
                ...(year && !Number.isNaN(Number(year))
                    ? {
                        AND: [
                            { OR: [{ yearFrom: null }, { yearFrom: { lte: Number(year) } }] },
                            { OR: [{ yearTo: null }, { yearTo: { gte: Number(year) } }] },
                        ],
                    }
                    : {}),
                ...(variant
                    ? {
                        OR: [
                            { variant: '' },
                            { variant: { equals: String(variant), mode: 'insensitive' } },
                        ],
                    }
                    : {}),
            }

            where.AND = where.AND || []
            if (matchedModelIds && matchedModelIds.length === 0) {
                where.AND.push({ fitmentType: 'UNIVERSAL' })
            } else {
                where.AND.push({
                    OR: [
                        { fitmentType: 'UNIVERSAL' },
                        { fitments: { some: fitmentWhere } },
                    ],
                })
            }
        }

        // Fetch PostgreSQL bike/category/brand-filtered rows, then apply variant-level
        // attributes, price, stock, exact search ranking, and sorting BEFORE pagination.
        const rawRows = await prisma.product.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: PRODUCT_INCLUDE,
        })

        let serialized = rawRows
            .map(serializeDbProduct)
            .filter((product) =>
                matchesProductFilters(product, {
                    helmetSize,
                    helmetType,
                    tyreSize,
                    tyrePosition,
                    tubeType,
                    lightType,
                    partType,
                    inStock,
                    minPrice,
                    maxPrice,
                })
            )

        const trimmedSearch = search ? String(search).trim() : ''
        if (trimmedSearch) {
            serialized = serialized
                .map((product) => ({ product, score: scoreSearchMatch(product, trimmedSearch) }))
                .filter((entry) => entry.score > 0)
                .sort((a, b) => {
                    if (sort === 'price-asc') {
                        const diff = Number(a.product.price || 0) - Number(b.product.price || 0)
                        return diff !== 0 ? diff : b.score - a.score
                    }
                    if (sort === 'price-desc') {
                        const diff = Number(b.product.price || 0) - Number(a.product.price || 0)
                        return diff !== 0 ? diff : b.score - a.score
                    }
                    if (sort === 'name-asc') {
                        const diff = a.product.name.localeCompare(b.product.name)
                        return diff !== 0 ? diff : b.score - a.score
                    }
                    if (b.score !== a.score) return b.score - a.score
                    const stockDiff = (b.product.stock > 0 ? 1 : 0) - (a.product.stock > 0 ? 1 : 0)
                    if (stockDiff !== 0) return stockDiff
                    return new Date(b.product.createdAt) - new Date(a.product.createdAt)
                })
                .map((entry) => entry.product)
        } else {
            if (sort === 'price-asc') {
                serialized.sort((a, b) => Number(a.price || 0) - Number(b.price || 0) || String(a.id).localeCompare(String(b.id)))
            } else if (sort === 'price-desc') {
                serialized.sort((a, b) => Number(b.price || 0) - Number(a.price || 0) || String(a.id).localeCompare(String(b.id)))
            } else if (sort === 'name-asc') {
                serialized.sort((a, b) => a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)))
            }
        }

        const total = serialized.length
        const items = serialized.slice(skip, skip + l)
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    // In-memory fallback (for automated tests / USE_DATABASE=false)
    const trimmedSearch = search ? String(search).trim() : ''
    let filtered = memProducts
        .filter((product) => !product.isDeleted)
        .map(normalizeMemProduct)
        .filter((product) => {
            const matchStatus = status === 'ALL' || (product.status || 'ACTIVE') === (status || 'ACTIVE')
            const matchCat = !category || product.category === category || product.categoryId === category
            const matchProductBrand = !productBrand || String(product.brand || '').toLowerCase().includes(String(productBrand).trim().toLowerCase())
            const matchVariantFilters = matchesProductFilters(product, {
                helmetSize,
                helmetType,
                tyreSize,
                tyrePosition,
                tubeType,
                lightType,
                partType,
                inStock,
                minPrice,
                maxPrice,
            })

            let matchFitmentMode = true
            if (fitmentMode === 'universal') {
                matchFitmentMode = product.fitmentType === 'UNIVERSAL'
            } else if (fitmentMode === 'compatible') {
                matchFitmentMode = product.fitmentType !== 'UNIVERSAL' && Array.isArray(product.compatibleBikes) && product.compatibleBikes.length > 0
            }

            let matchBike = true
            if (company || model || year || variant) {
                if (product.fitmentType === 'UNIVERSAL') {
                    matchBike = true
                } else if (!product.compatibleBikes || !Array.isArray(product.compatibleBikes) || product.compatibleBikes.length === 0) {
                    matchBike = false
                } else {
                    const reqCompany = normalizeFitmentToken(company)
                    const reqModel = normalizeFitmentToken(model)
                    matchBike = product.compatibleBikes.some((b) => {
                        const matchCompany = !reqCompany || normalizeFitmentToken(b.company) === reqCompany
                        const matchModel = !reqModel || normalizeFitmentToken(b.model) === reqModel
                        return matchCompany && matchModel && matchesYearConstraint(b, year) && matchesVariantConstraint(b, variant)
                    })
                }
            }
            return matchStatus && matchCat && matchProductBrand && matchVariantFilters && matchFitmentMode && matchBike
        })

    if (trimmedSearch) {
        filtered = filtered
            .map((product) => ({ product, score: scoreSearchMatch(product, trimmedSearch) }))
            .filter((entry) => entry.score > 0)
            .sort((a, b) => {
                if (sort === 'price-asc') {
                    const diff = Number(a.product.price || 0) - Number(b.product.price || 0)
                    return diff !== 0 ? diff : b.score - a.score
                }
                if (sort === 'price-desc') {
                    const diff = Number(b.product.price || 0) - Number(a.product.price || 0)
                    return diff !== 0 ? diff : b.score - a.score
                }
                if (sort === 'name-asc') {
                    const diff = a.product.name.localeCompare(b.product.name)
                    return diff !== 0 ? diff : b.score - a.score
                }
                if (b.score !== a.score) return b.score - a.score
                const stockDiff = (b.product.stock > 0 ? 1 : 0) - (a.product.stock > 0 ? 1 : 0)
                if (stockDiff !== 0) return stockDiff
                return 0
            })
            .map((entry) => entry.product)
    } else {
        if (sort === 'price-asc') filtered = [...filtered].sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
        else if (sort === 'price-desc') filtered = [...filtered].sort((a, b) => Number(b.price || 0) - Number(a.price || 0))
        else if (sort === 'name-asc') filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name))
    }

    const total = filtered.length
    const items = filtered.slice(skip, skip + l)
    return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
}

export async function dbFindProduct(idOrSlug) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const row = await prisma.product.findFirst({
            where: {
                isDeleted: false,
                OR: [{ id: idOrSlug }, { slug: idOrSlug }],
            },
            include: PRODUCT_INCLUDE,
        })
        return serializeDbProduct(row)
    }
    const found = memProducts.find((p) => (p.id === idOrSlug || p.slug === idOrSlug) && !p.isDeleted) || null
    return found ? normalizeMemProduct(found) : null
}

async function resolveCategoryId(prisma, categoryInput, categoryIdInput) {
    if (categoryIdInput) {
        const byId = await prisma.category.findUnique({ where: { id: categoryIdInput } })
        if (byId) return byId.id
    }
    if (!categoryInput) return null
    const cat = await prisma.category.findFirst({
        where: {
            OR: [
                { slug: { equals: String(categoryInput), mode: 'insensitive' } },
                { id: String(categoryInput) },
                { name: { equals: String(categoryInput), mode: 'insensitive' } },
            ],
        },
    })
    return cat?.id || null
}

async function resolveFitmentPayloads(prisma, compatibleBikes = []) {
    if (!Array.isArray(compatibleBikes) || compatibleBikes.length === 0) return []
    const allModels = await prisma.bikeModel.findMany({ include: { brand: true } })
    const resolved = []
    for (const entry of compatibleBikes) {
        let modelRow = null
        if (entry.bikeModelId) {
            modelRow = allModels.find((m) => m.id === entry.bikeModelId)
        }
        if (!modelRow) {
            const cTok = normalizeFitmentToken(entry.company || entry.brand)
            const mTok = normalizeFitmentToken(entry.model)
            modelRow = allModels.find((m) => {
                const brandMatches = !cTok || normalizeFitmentToken(m.brand.name) === cTok || normalizeFitmentToken(m.brand.slug) === cTok
                const modelMatches = normalizeFitmentToken(m.name) === mTok || normalizeFitmentToken(m.slug) === mTok
                return brandMatches && modelMatches
            })
        }
        if (modelRow) {
            resolved.push({
                bikeModelId: modelRow.id,
                yearFrom: entry.yearFrom ? Number(entry.yearFrom) : null,
                yearTo: entry.yearTo ? Number(entry.yearTo) : null,
                variant: String(entry.variant || '').trim(),
                notes: entry.notes ? String(entry.notes).trim() : null,
            })
        }
    }
    return resolved
}

function sanitizeVariantsForPersistence(variantsInput = []) {
    if (!Array.isArray(variantsInput)) return []
    const cleaned = variantsInput
        .filter((v) => v && String(v.label || '').trim())
        .map((v, idx) => ({
            ...(v.id ? { id: String(v.id).trim() } : {}),
            sku: v.sku ? String(v.sku).trim() : null,
            label: String(v.label).trim(),
            optionName: String(v.optionName || 'Option').trim(),
            attributes: normalizeAttributes(v.attributes),
            price: Math.max(0, Math.round(Number(v.price ?? 0))),
            stock: Math.max(0, Math.round(Number(v.stock ?? 0))),
            isDefault: v.isDefault !== undefined ? Boolean(v.isDefault) : idx === 0,
            status: ['ACTIVE', 'INACTIVE', 'DRAFT'].includes(v.status) ? v.status : 'ACTIVE',
        }))
    if (cleaned.length > 0 && !cleaned.some((v) => v.isDefault)) {
        cleaned[0].isDefault = true
    }
    return cleaned
}

function summarizeVariantTotals(variants = [], fallbackPrice = 0, fallbackStock = 0) {
    if (!Array.isArray(variants) || variants.length === 0) {
        return {
            price: Number(fallbackPrice || 0),
            stock: Number(fallbackStock || 0),
        }
    }
    const active = variants.filter((v) => v.status === 'ACTIVE')
    const pricePool = active.length > 0 ? active : variants
    return {
        price: Math.min(...pricePool.map((v) => Number(v.price || 0))),
        stock: active.reduce((sum, v) => sum + Number(v.stock || 0), 0),
    }
}

export async function dbCreateProduct(data, actorId = null) {
    const prisma = await prismaOrNull()
    const cleanVariants = Array.isArray(data.variants) ? sanitizeVariantsForPersistence(data.variants) : []
    const totals = summarizeVariantTotals(cleanVariants, data.price, data.stock)

    if (prisma) {
        const baseSlug = data.slug ? slugify(data.slug) : `${slugify(data.name)}-${crypto.randomBytes(3).toString('hex')}`
        const categoryId = await resolveCategoryId(prisma, data.category, data.categoryId)
        const fitmentPayloads = await resolveFitmentPayloads(prisma, data.compatibleBikes)

        const created = await prisma.$transaction(async (tx) => {
            const product = await tx.product.create({
                data: {
                    slug: baseSlug,
                    sku: data.sku || null,
                    name: String(data.name).trim(),
                    brand: String(data.brand).trim(),
                    description: data.description || null,
                    price: Number(totals.price),
                    currency: 'INR',
                    stock: Number(totals.stock),
                    lowStockThreshold: Number(data.lowStockThreshold ?? 5),
                    status: data.status || 'ACTIVE',
                    fitmentType: data.fitmentType || (fitmentPayloads.length > 0 ? 'VEHICLE_SPECIFIC' : 'UNIVERSAL'),
                    image: data.image || null,
                    tag: data.tag || null,
                    attributes: normalizeAttributes(data.attributes),
                    categoryId,
                    isDeleted: false,
                    ...(fitmentPayloads.length > 0 ? { fitments: { create: fitmentPayloads } } : {}),
                    ...(cleanVariants.length > 0
                        ? {
                            variants: {
                                create: cleanVariants.map(({ id: _omitId, ...rest }) => rest),
                            },
                        }
                        : {}),
                },
                include: PRODUCT_INCLUDE,
            })

            if (product.stock > 0) {
                await tx.inventoryTransaction.create({
                    data: {
                        productId: product.id,
                        delta: product.stock,
                        previousStock: 0,
                        newStock: product.stock,
                        reason: 'INITIAL_STOCK',
                        actorId,
                    },
                })
            }
            return product
        }, { maxWait: 10_000, timeout: 25_000 })

        return serializeDbProduct(created)
    }

    const memId = `prod_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`
    const product = {
        id: memId,
        slug: data.slug || slugify(data.name),
        currency: 'INR',
        isDeleted: false,
        deletedAt: null,
        status: data.status || 'ACTIVE',
        fitmentType: data.fitmentType || (Array.isArray(data.compatibleBikes) && data.compatibleBikes.length > 0 ? 'VEHICLE_SPECIFIC' : 'UNIVERSAL'),
        attributes: normalizeAttributes(data.attributes),
        ...data,
        price: totals.price,
        stock: totals.stock,
        variants: cleanVariants.map((v) => ({
            ...v,
            id: v.id || `var_${crypto.randomUUID()}`,
            productId: memId,
        })),
    }
    memProducts.push(product)
    return normalizeMemProduct(product)
}

export async function dbUpdateProduct(id, data, actorId = null) {
    const prisma = await prismaOrNull()
    const hasVariantsUpdate = Array.isArray(data.variants)
    const cleanVariants = hasVariantsUpdate ? sanitizeVariantsForPersistence(data.variants) : null

    if (prisma) {
        const existing = await prisma.product.findFirst({ where: { id, isDeleted: false } })
        if (!existing) return null

        const updatePayload = {}
        if (data.name !== undefined) updatePayload.name = String(data.name).trim()
        if (data.brand !== undefined) updatePayload.brand = String(data.brand).trim()
        if (data.description !== undefined) updatePayload.description = data.description
        if (data.price !== undefined) updatePayload.price = Number(data.price)
        if (data.sku !== undefined) updatePayload.sku = data.sku || null
        if (data.stock !== undefined) updatePayload.stock = Number(data.stock)
        if (data.lowStockThreshold !== undefined) updatePayload.lowStockThreshold = Number(data.lowStockThreshold)
        if (data.status !== undefined) updatePayload.status = data.status
        if (data.fitmentType !== undefined) updatePayload.fitmentType = data.fitmentType
        if (data.image !== undefined) updatePayload.image = data.image
        if (data.tag !== undefined) updatePayload.tag = data.tag
        if (data.attributes !== undefined) updatePayload.attributes = normalizeAttributes(data.attributes)
        if (data.category !== undefined || data.categoryId !== undefined) {
            updatePayload.categoryId = await resolveCategoryId(prisma, data.category, data.categoryId)
        }

        if (hasVariantsUpdate && cleanVariants.length > 0) {
            const totals = summarizeVariantTotals(cleanVariants, data.price ?? existing.price, data.stock ?? existing.stock)
            updatePayload.price = totals.price
            updatePayload.stock = totals.stock
        }

        const fitmentPayloads = Array.isArray(data.compatibleBikes)
            ? await resolveFitmentPayloads(prisma, data.compatibleBikes)
            : null

        const updated = await prisma.$transaction(async (tx) => {
            if (fitmentPayloads !== null) {
                await tx.productFitment.deleteMany({ where: { productId: id } })
                if (fitmentPayloads.length > 0) {
                    await tx.productFitment.createMany({
                        data: fitmentPayloads.map((f) => ({ productId: id, ...f })),
                        skipDuplicates: true,
                    })
                }
            }

            if (hasVariantsUpdate) {
                const existingVariants = await tx.productVariant.findMany({ where: { productId: id } })
                const existingIdSet = new Set(existingVariants.map((ev) => ev.id))
                const retainedIds = new Set(cleanVariants.map((v) => v.id).filter((vid) => vid && existingIdSet.has(vid)))
                const toDelete = existingVariants.filter((ev) => !retainedIds.has(ev.id)).map((ev) => ev.id)
                if (toDelete.length > 0) {
                    await tx.productVariant.deleteMany({ where: { id: { in: toDelete } } })
                }
                for (const v of cleanVariants) {
                    const variantFields = {
                        sku: v.sku,
                        label: v.label,
                        optionName: v.optionName,
                        attributes: v.attributes,
                        price: v.price,
                        stock: v.stock,
                        isDefault: v.isDefault,
                        status: v.status,
                    }
                    if (v.id && existingIdSet.has(v.id)) {
                        await tx.productVariant.update({
                            where: { id: v.id },
                            data: variantFields,
                        })
                    } else {
                        await tx.productVariant.create({
                            data: { productId: id, ...variantFields },
                        })
                    }
                }
            }

            const row = await tx.product.update({
                where: { id },
                data: updatePayload,
                include: PRODUCT_INCLUDE,
            })

            const nextStock = row.stock
            if (nextStock !== existing.stock) {
                await tx.inventoryTransaction.create({
                    data: {
                        productId: id,
                        delta: nextStock - existing.stock,
                        previousStock: existing.stock,
                        newStock: nextStock,
                        reason: data.reason || 'ADMIN_STOCK_UPDATE',
                        actorId,
                    },
                })
            }

            return row
        }, { maxWait: 10_000, timeout: 25_000 })

        return serializeDbProduct(updated)
    }

    const product = memProducts.find((p) => p.id === id && !p.isDeleted)
    if (!product) return null
    Object.assign(product, data)
    if (hasVariantsUpdate) {
        product.variants = cleanVariants.map((v) => ({
            ...v,
            id: v.id || `var_${crypto.randomUUID()}`,
            productId: id,
        }))
        const totals = summarizeVariantTotals(product.variants, product.price, product.stock)
        product.price = totals.price
        product.stock = totals.stock
    }
    return normalizeMemProduct(product)
}

export async function dbDeleteProduct(id) {
    const prisma = await prismaOrNull()
    const now = new Date()
    if (prisma) {
        const updated = await prisma.product.update({
            where: { id },
            data: { isDeleted: true, deletedAt: now, status: 'INACTIVE' },
            include: PRODUCT_INCLUDE,
        })
        return serializeDbProduct(updated)
    }
    const product = memProducts.find((p) => p.id === id && !p.isDeleted)
    if (!product) return null
    product.isDeleted = true
    product.deletedAt = now.toISOString()
    return product
}

// ─── fitments & inventory ─────────────────────────────────────────────────────

export async function dbGetFitments({ productId, bikeModelId } = {}) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const where = {}
        if (productId) where.productId = productId
        if (bikeModelId) where.bikeModelId = bikeModelId
        const rows = await prisma.productFitment.findMany({
            where,
            include: {
                product: { select: { id: true, name: true, brand: true, sku: true, fitmentType: true } },
                bikeModel: { include: { brand: true } },
            },
            orderBy: { createdAt: 'desc' },
        })
        return rows.map((f) => ({
            id: f.id,
            productId: f.productId,
            productName: f.product?.name || '',
            productBrand: f.product?.brand || '',
            bikeModelId: f.bikeModelId,
            brandId: f.bikeModel?.brand?.slug || f.bikeModel?.brandId || '',
            company: f.bikeModel?.brand?.name || '',
            model: f.bikeModel?.name || '',
            modelSlug: f.bikeModel?.slug || '',
            yearFrom: f.yearFrom,
            yearTo: f.yearTo,
            variant: f.variant || '',
            notes: f.notes || '',
            createdAt: f.createdAt,
        }))
    }
    const entries = []
    for (const p of memProducts) {
        if (p.isDeleted) continue
        for (const b of p.compatibleBikes || []) {
            if (productId && p.id !== productId) continue
            entries.push({
                id: b.id || `fit_${p.id}_${normalizeFitmentToken(b.company)}_${normalizeFitmentToken(b.model)}`,
                productId: p.id,
                productName: p.name,
                company: b.company,
                model: b.model,
                yearFrom: b.yearFrom || null,
                yearTo: b.yearTo || null,
                variant: b.variant || '',
            })
        }
    }
    return entries
}

export async function dbUpsertFitment({ productId, bikeModelId, brandName, modelName, yearFrom = null, yearTo = null, variant = '', notes = null }) {
    const prisma = await prismaOrNull()
    if (prisma) {
        let resolvedModelId = bikeModelId
        if (!resolvedModelId && modelName) {
            const foundModel = await prisma.bikeModel.findFirst({
                where: {
                    OR: [
                        { id: modelName },
                        { slug: { equals: modelName, mode: 'insensitive' } },
                        { name: { equals: modelName, mode: 'insensitive' } },
                    ],
                    ...(brandName
                        ? {
                            brand: {
                                OR: [
                                    { id: brandName },
                                    { slug: { equals: brandName, mode: 'insensitive' } },
                                    { name: { equals: brandName, mode: 'insensitive' } },
                                ],
                            },
                        }
                        : {}),
                },
            })
            resolvedModelId = foundModel?.id
        }
        if (!resolvedModelId) {
            const err = new Error('Target motorcycle model not found')
            err.statusCode = 404
            err.code = 'MODEL_NOT_FOUND'
            throw err
        }

        const cleanVariant = String(variant || '').trim()
        const row = await prisma.productFitment.upsert({
            where: {
                productId_bikeModelId_variant: {
                    productId,
                    bikeModelId: resolvedModelId,
                    variant: cleanVariant,
                },
            },
            create: {
                productId,
                bikeModelId: resolvedModelId,
                yearFrom: yearFrom ? Number(yearFrom) : null,
                yearTo: yearTo ? Number(yearTo) : null,
                variant: cleanVariant,
                notes: notes || null,
            },
            update: {
                yearFrom: yearFrom ? Number(yearFrom) : null,
                yearTo: yearTo ? Number(yearTo) : null,
                notes: notes || null,
            },
            include: {
                product: { select: { id: true, name: true } },
                bikeModel: { include: { brand: true } },
            },
        })
        await prisma.product.update({
            where: { id: productId },
            data: { fitmentType: 'VEHICLE_SPECIFIC' },
        })
        return {
            id: row.id,
            productId: row.productId,
            productName: row.product?.name,
            bikeModelId: row.bikeModelId,
            company: row.bikeModel?.brand?.name,
            model: row.bikeModel?.name,
            yearFrom: row.yearFrom,
            yearTo: row.yearTo,
            variant: row.variant,
            notes: row.notes,
        }
    }

    const p = memProducts.find((item) => item.id === productId)
    if (!p) return null
    p.compatibleBikes = p.compatibleBikes || []
    const fitId = `fit_${p.id}_${normalizeFitmentToken(brandName)}_${normalizeFitmentToken(modelName)}`
    p.compatibleBikes.push({ id: fitId, company: brandName, model: modelName, yearFrom, yearTo, variant })
    return { id: fitId, productId, company: brandName, model: modelName, yearFrom, yearTo, variant }
}

export async function dbDeleteFitment(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.productFitment.delete({ where: { id } })
    }
    for (const p of memProducts) {
        if (!Array.isArray(p.compatibleBikes)) continue
        p.compatibleBikes = p.compatibleBikes.filter((b) => {
            const bid = b.id || `fit_${p.id}_${normalizeFitmentToken(b.company)}_${normalizeFitmentToken(b.model)}`
            return bid !== id
        })
    }
    return { id }
}

export async function dbAdjustInventory({ productId, variantId = null, newStock, delta, reason = 'MANUAL_ADJUSTMENT', actorId = null, referenceId = null }) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.$transaction(async (tx) => {
            const product = await tx.product.findFirst({
                where: { id: productId, isDeleted: false },
                include: { variants: true },
            })
            if (!product) {
                const err = new Error('Product not found')
                err.statusCode = 404
                err.code = 'PRODUCT_NOT_FOUND'
                throw err
            }

            const variants = Array.isArray(product.variants) ? product.variants : []
            if (variants.length > 0) {
                const activeVariants = variants.filter((v) => v.status === 'ACTIVE')
                let targetVariant = null
                if (variantId) {
                    targetVariant = variants.find((v) => v.id === variantId) || null
                    if (!targetVariant) {
                        const err = new Error('Product variant not found')
                        err.statusCode = 404
                        err.code = 'VARIANT_NOT_FOUND'
                        throw err
                    }
                } else if (activeVariants.length === 1) {
                    targetVariant = activeVariants[0]
                } else {
                    const err = new Error('Select a specific product variant when adjusting stock on a multi-variant item')
                    err.statusCode = 400
                    err.code = 'VARIANT_REQUIRED'
                    throw err
                }

                const prevVarStock = Number(targetVariant.stock || 0)
                const nextVarStock = newStock !== undefined ? Number(newStock) : prevVarStock + Number(delta || 0)
                if (nextVarStock < 0) {
                    const err = new Error('Resulting variant stock cannot be negative')
                    err.statusCode = 409
                    err.code = 'INSUFFICIENT_STOCK'
                    throw err
                }

                await tx.productVariant.update({
                    where: { id: targetVariant.id },
                    data: { stock: nextVarStock },
                })
                const refreshedVariants = await tx.productVariant.findMany({
                    where: { productId, status: 'ACTIVE' },
                })
                const nextTotalStock = refreshedVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)

                const updated = await tx.product.update({
                    where: { id: productId },
                    data: { stock: nextTotalStock },
                    include: PRODUCT_INCLUDE,
                })
                const txLog = await tx.inventoryTransaction.create({
                    data: {
                        productId,
                        delta: nextVarStock - prevVarStock,
                        previousStock: prevVarStock,
                        newStock: nextVarStock,
                        reason: `${reason} (${targetVariant.label})`,
                        actorId,
                        referenceId,
                    },
                })
                return { product: serializeDbProduct(updated), transaction: txLog }
            }

            const nextStock = newStock !== undefined ? Number(newStock) : product.stock + Number(delta || 0)
            if (nextStock < 0) {
                const err = new Error('Resulting stock cannot be negative')
                err.statusCode = 409
                err.code = 'INSUFFICIENT_STOCK'
                throw err
            }
            const updated = await tx.product.update({
                where: { id: productId },
                data: { stock: nextStock },
                include: PRODUCT_INCLUDE,
            })
            const txLog = await tx.inventoryTransaction.create({
                data: {
                    productId,
                    delta: nextStock - product.stock,
                    previousStock: product.stock,
                    newStock: nextStock,
                    reason,
                    actorId,
                    referenceId,
                },
            })
            return { product: serializeDbProduct(updated), transaction: txLog }
        }, { maxWait: 10_000, timeout: 25_000 })
    }

    const product = memProducts.find((p) => p.id === productId && !p.isDeleted)
    if (!product) return null

    if (Array.isArray(product.variants) && product.variants.length > 0) {
        const activeVariants = product.variants.filter((v) => (v.status || 'ACTIVE') === 'ACTIVE')
        let targetVariant = null
        if (variantId) {
            targetVariant = product.variants.find((v) => v.id === variantId) || null
            if (!targetVariant) {
                const err = new Error('Product variant not found')
                err.statusCode = 404
                err.code = 'VARIANT_NOT_FOUND'
                throw err
            }
        } else if (activeVariants.length === 1) {
            targetVariant = activeVariants[0]
        } else {
            const err = new Error('Select a specific product variant when adjusting stock on a multi-variant item')
            err.statusCode = 400
            err.code = 'VARIANT_REQUIRED'
            throw err
        }

        const prevVar = Number(targetVariant.stock || 0)
        const nextVar = newStock !== undefined ? Number(newStock) : prevVar + Number(delta || 0)
        if (nextVar < 0) {
            const err = new Error('Resulting variant stock cannot be negative')
            err.statusCode = 409
            err.code = 'INSUFFICIENT_STOCK'
            throw err
        }
        targetVariant.stock = nextVar
        product.stock = product.variants
            .filter((v) => (v.status || 'ACTIVE') === 'ACTIVE')
            .reduce((sum, v) => sum + Number(v.stock || 0), 0)
        const entry = {
            id: `inv_${Date.now()}`,
            productId,
            delta: nextVar - prevVar,
            previousStock: prevVar,
            newStock: nextVar,
            reason: `${reason} (${targetVariant.label})`,
            actorId,
            createdAt: new Date().toISOString(),
        }
        memInventoryTx.unshift(entry)
        return { product: normalizeMemProduct(product), transaction: entry }
    }

    const prev = product.stock
    const nextStock = newStock !== undefined ? Number(newStock) : prev + Number(delta || 0)
    if (nextStock < 0) {
        const err = new Error('Resulting stock cannot be negative')
        err.statusCode = 409
        err.code = 'INSUFFICIENT_STOCK'
        throw err
    }
    product.stock = nextStock
    const entry = {
        id: `inv_${Date.now()}`,
        productId,
        delta: nextStock - prev,
        previousStock: prev,
        newStock: nextStock,
        reason,
        actorId,
        createdAt: new Date().toISOString(),
    }
    memInventoryTx.unshift(entry)
    return { product, transaction: entry }
}

export async function dbGetInventoryTransactions({ limit = 50 } = {}) {
    const prisma = await prismaOrNull()
    const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 50))
    if (prisma) {
        return prisma.inventoryTransaction.findMany({
            take: l,
            orderBy: { createdAt: 'desc' },
            include: { product: { select: { id: true, name: true, sku: true, brand: true } } },
        })
    }
    return memInventoryTx.slice(0, l)
}

// ─── categories ───────────────────────────────────────────────────────────────

export async function dbGetCategories() {
    const prisma = await prismaOrNull()
    if (prisma) {
        const rows = await prisma.category.findMany({
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            include: { _count: { select: { products: { where: { isDeleted: false } } } } },
        })
        return rows.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description || '',
            image: c.image || `/images/categories/${c.slug}.webp`,
            sortOrder: c.sortOrder,
            productCount: c._count.products,
        }))
    }
    return partCategories.map((c, idx) => ({
        id: c.slug,
        name: c.name,
        slug: c.slug,
        description: c.desc,
        image: c.image,
        sortOrder: idx + 1,
        productCount: memProducts.filter((p) => !p.isDeleted && p.category === c.slug).length,
    }))
}

export async function dbCreateCategory(data) {
    const prisma = await prismaOrNull()
    const slug = data.slug ? slugify(data.slug) : slugify(data.name)
    if (prisma) {
        return prisma.category.create({
            data: {
                name: data.name,
                slug,
                description: data.description || null,
                image: data.image || null,
                sortOrder: Number(data.sortOrder || 0),
            },
        })
    }
    return { id: `cat_${Date.now()}`, name: data.name, slug, description: data.description || '', image: data.image || '' }
}

export async function dbUpdateCategory(id, data) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.category.update({
            where: { id },
            data: {
                ...(data.name !== undefined ? { name: data.name } : {}),
                ...(data.slug !== undefined ? { slug: slugify(data.slug) } : {}),
                ...(data.description !== undefined ? { description: data.description } : {}),
                ...(data.image !== undefined ? { image: data.image } : {}),
                ...(data.sortOrder !== undefined ? { sortOrder: Number(data.sortOrder) } : {}),
            },
        })
    }
    return { id, ...data }
}

export async function dbDeleteCategory(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.category.delete({ where: { id } })
    }
    return { id }
}

// ─── orders ───────────────────────────────────────────────────────────────────

export async function dbGetOrders({ page, limit, status, search } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = {}
        if (status && status !== 'ALL') where.status = status
        if (search) {
            where.OR = [
                { number: { contains: search, mode: 'insensitive' } },
                { shippingName: { contains: search, mode: 'insensitive' } },
                { trackingNumber: { contains: search, mode: 'insensitive' } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
            ]
        }
        const [items, total] = await Promise.all([
            prisma.order.findMany({
                where,
                include: {
                    items: {
                        include: {
                            product: { select: { id: true, name: true, brand: true, image: true } },
                            variant: { select: { id: true, label: true, optionName: true, sku: true } },
                        },
                    },
                    user: { select: { id: true, name: true, email: true, phone: true } },
                    payment: true,
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.order.count({ where }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    let all = [...memOrders.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    if (status && status !== 'ALL') all = all.filter((o) => o.status === status)
    if (search) {
        const q = search.toLowerCase()
        all = all.filter((o) => `${o.number} ${o.shippingName || ''} ${o.trackingNumber || ''}`.toLowerCase().includes(q))
    }
    return { items: all.slice(skip, skip + l), total: all.length, page: p, limit: l, totalPages: Math.max(1, Math.ceil(all.length / l)) }
}

export async function dbGetUserOrders(userId, { page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const [items, total] = await Promise.all([
            prisma.order.findMany({
                where: { userId },
                include: {
                    items: {
                        include: {
                            product: { select: { id: true, name: true, brand: true, image: true } },
                            variant: { select: { id: true, label: true, optionName: true, sku: true } },
                        },
                    },
                    payment: true,
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.order.count({ where: { userId } }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    const all = [...memOrders.values()]
        .filter((o) => o.userId === userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return { items: all.slice(skip, skip + l), total: all.length, page: p, limit: l, totalPages: Math.max(1, Math.ceil(all.length / l)) }
}

export async function dbFindOrder(idOrNumber) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.order.findFirst({
            where: { OR: [{ id: idOrNumber }, { number: idOrNumber }] },
            include: {
                items: {
                    include: {
                        product: { select: { id: true, name: true, brand: true, image: true } },
                        variant: { select: { id: true, label: true, optionName: true, sku: true } },
                    },
                },
                payment: true,
                user: { select: { id: true, name: true, email: true, phone: true } },
            },
        })
    }
    return memOrders.get(idOrNumber) || [...memOrders.values()].find((o) => o.number === idOrNumber) || null
}

export async function dbCreateOrder(order) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const { items, ...rest } = order
        return prisma.order.create({
            data: {
                ...rest,
                items: {
                    create: items.map(({ productId, variantId, variantLabel, quantity, unitPrice }) => ({
                        productId,
                        variantId: variantId || null,
                        variantLabel: variantLabel || null,
                        quantity,
                        unitPrice,
                    })),
                },
            },
            include: { items: true, payment: true },
        })
    }
    memOrders.set(order.id, order)
    return order
}

export async function dbUpdateOrderStatus(id, status, { trackingNumber, carrier, note, expectedStatus } = {}) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const existing = await prisma.order.findUnique({ where: { id } })
        if (!existing) return null
        const prevHistory = Array.isArray(existing.statusHistory) ? existing.statusHistory : []
        const nextHistory = [
            ...prevHistory,
            { status, note: note || null, timestamp: new Date().toISOString() },
        ]
        return prisma.order.update({
            where: { id, ...(expectedStatus ? { status: expectedStatus } : {}) },
            data: {
                status,
                statusHistory: nextHistory,
                ...(trackingNumber !== undefined ? { trackingNumber } : {}),
                ...(carrier !== undefined ? { carrier } : {}),
            },
            include: { items: true, payment: true },
        }).catch(error => {
            if (!expectedStatus || error.code !== 'P2025') throw error
            throw Object.assign(new Error('Order status changed. Refresh the order.'), { statusCode: 409, code: 'ORDER_CHANGED' })
        })
    }
    const order = memOrders.get(id)
    if (!order) return null
    order.status = status
    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber
    if (carrier !== undefined) order.carrier = carrier
    order.statusHistory = [
        ...(Array.isArray(order.statusHistory) ? order.statusHistory : []),
        { status, note: note || null, timestamp: new Date().toISOString() },
    ]
    return order
}

// ─── payments & coupons ───────────────────────────────────────────────────────

export async function dbCreatePayment(payment) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.payment.upsert({
            where: { orderId: payment.orderId },
            create: {
                id: payment.id,
                provider: payment.provider || 'RAZORPAY',
                providerOrderId: payment.providerOrderId || null,
                providerPaymentId: payment.providerPaymentId || null,
                method: payment.method || null,
                reference: payment.reference || null,
                signature: payment.signature || null,
                rawPayload: payment.rawPayload || undefined,
                amount: payment.amount,
                currency: payment.currency || 'INR',
                status: payment.status,
                paidAt: payment.paidAt ? new Date(payment.paidAt) : null,
                verifiedAt: payment.verifiedAt ? new Date(payment.verifiedAt) : null,
                orderId: payment.orderId,
            },
            update: {
                provider: payment.provider || undefined,
                providerOrderId: payment.providerOrderId || undefined,
                providerPaymentId: payment.providerPaymentId || undefined,
                method: payment.method || undefined,
                reference: payment.reference || undefined,
                signature: payment.signature || undefined,
                rawPayload: payment.rawPayload || undefined,
                status: payment.status,
                paidAt: payment.paidAt ? new Date(payment.paidAt) : undefined,
                verifiedAt: payment.verifiedAt ? new Date(payment.verifiedAt) : undefined,
            },
        })
    }
    memPayments.set(payment.id, payment)
    const order = memOrders.get(payment.orderId)
    if (order) order.payment = payment
    return payment
}

export async function dbGetPayments({ page = 1, limit = 50 } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)
    if (prisma) {
        const [items, total] = await Promise.all([
            prisma.payment.findMany({
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
                include: { order: { select: { id: true, number: true, userId: true } } },
            }),
            prisma.payment.count(),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    const items = [...memPayments.values()]
    return { items, total: items.length, page: 1, limit: items.length || 20, totalPages: 1 }
}

export async function dbGetCoupons() {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } })
    }
    return [...memCoupons.values()]
}

export async function dbCreateCoupon(data) {
    const prisma = await prismaOrNull()
    const code = String(data.code).trim().toUpperCase()
    if (prisma) {
        return prisma.coupon.create({
            data: {
                code,
                discountType: data.discountType,
                discountValue: Number(data.discountValue),
                active: true,
                expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
            },
        })
    }
    const c = { id: `coupon_${Date.now()}`, code, ...data, active: true, createdAt: new Date().toISOString() }
    memCoupons.set(code, c)
    return c
}

// ─── customers ────────────────────────────────────────────────────────────────

export async function dbGetCustomers(excludeEmail, { page, limit, search } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = {
            ...(excludeEmail ? { NOT: { email: excludeEmail } } : {}),
            ...(search
                ? {
                    OR: [
                        { name: { contains: search, mode: 'insensitive' } },
                        { email: { contains: search, mode: 'insensitive' } },
                        { phone: { contains: search, mode: 'insensitive' } },
                    ],
                }
                : {}),
        }
        const [items, total] = await Promise.all([
            prisma.user.findMany({
                where,
                select: {
                    id: true,
                    email: true,
                    name: true,
                    phone: true,
                    role: true,
                    status: true,
                    lastLoginAt: true,
                    createdAt: true,
                    _count: { select: { orders: true, addresses: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.user.count({ where }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    const all = [...memUsers.values()]
        .filter((u) => u.email !== excludeEmail)
        .map(({ id, email, phone, name, role, status, createdAt }) => ({
            id,
            email,
            phone,
            name,
            role: role || 'CUSTOMER',
            status: status || 'ACTIVE',
            createdAt,
        }))
    return { items: all, total: all.length, page: 1, limit: all.length || 20, totalPages: 1 }
}

export async function dbGetCustomerById(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                email: true,
                name: true,
                phone: true,
                role: true,
                status: true,
                lastLoginAt: true,
                createdAt: true,
                orders: { orderBy: { createdAt: 'desc' }, take: 20 },
                addresses: true,
            },
        })
    }
    const found = [...memUsers.values()].find((u) => u.id === id)
    if (!found) return null
    const { passwordHash, ...safe } = found
    return safe
}

// ─── reviews ──────────────────────────────────────────────────────────────────

export async function dbGetProductReviews(productId, { page, limit } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)

    if (prisma) {
        const where = { productId, approved: true }
        const [items, total] = await Promise.all([
            prisma.review.findMany({
                where,
                include: { user: { select: { id: true, name: true } } },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.review.count({ where }),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }

    const all = [...memReviews.values()]
        .filter((r) => r.productId === productId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return { items: all, total: all.length, page: 1, limit: all.length, totalPages: 1 }
}

export async function dbGetAllReviews({ page = 1, limit = 50 } = {}) {
    const prisma = await prismaOrNull()
    const { page: p, limit: l, skip } = parsePagination(page, limit)
    if (prisma) {
        const [items, total] = await Promise.all([
            prisma.review.findMany({
                include: {
                    user: { select: { id: true, name: true, email: true } },
                    product: { select: { id: true, name: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: l,
            }),
            prisma.review.count(),
        ])
        return { items, total, page: p, limit: l, totalPages: Math.ceil(total / l) }
    }
    const all = [...memReviews.values()]
    return { items: all, total: all.length, page: 1, limit: all.length || 20, totalPages: 1 }
}

export async function dbGetUserReviews(userId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findMany({
            where: { userId },
            include: { product: { select: { id: true, name: true, brand: true } } },
            orderBy: { createdAt: 'desc' },
        })
    }
    return [...memReviews.values()]
        .filter((r) => r.userId === userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export async function dbFindReview(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findUnique({ where: { id } })
    }
    return memReviews.get(id) || null
}

export async function dbFindUserProductReview(userId, productId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.findFirst({ where: { userId, productId } })
    }
    return [...memReviews.values()].find((r) => r.userId === userId && r.productId === productId) || null
}

export async function dbHasPurchasedProduct(userId, productId) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const orderItem = await prisma.orderItem.findFirst({
            where: {
                productId,
                order: { userId, status: { not: 'CANCELLED' } },
            },
        })
        return Boolean(orderItem)
    }
    const userOrders = [...memOrders.values()].filter((o) => o.userId === userId && o.status !== 'CANCELLED')
    return userOrders.some(
        (order) =>
            Array.isArray(order.items) &&
            order.items.some((item) => item.productId === productId || item.product?.id === productId)
    )
}

export async function dbCreateReview(review) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.create({ data: review })
    }
    memReviews.set(review.id, review)
    return review
}

export async function dbUpdateReview(id, data) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.update({ where: { id }, data })
    }
    const review = memReviews.get(id)
    if (!review) return null
    Object.assign(review, data, { updatedAt: new Date().toISOString() })
    return review
}

export async function dbDeleteReview(id) {
    const prisma = await prismaOrNull()
    if (prisma) {
        return prisma.review.delete({ where: { id } })
    }
    const review = memReviews.get(id)
    if (!review) return null
    memReviews.delete(id)
    return review
}

// ─── settings & payment methods ──────────────────────────────────────────────

export async function dbGetStoreSettings(key = 'general') {
    const prisma = await prismaOrNull()
    if (prisma) {
        const row = await prisma.storeSetting.findUnique({ where: { key } })
        return row?.value || memSettings.get(key) || {}
    }
    return memSettings.get(key) || {}
}

export async function dbSaveStoreSettings(key = 'general', value = {}) {
    const prisma = await prismaOrNull()
    if (prisma) {
        const existing = (await dbGetStoreSettings(key)) || {}
        const merged = { ...existing, ...value }
        const row = await prisma.storeSetting.upsert({
            where: { key },
            create: { key, value: merged },
            update: { value: merged },
        })
        return row.value
    }
    const merged = { ...(memSettings.get(key) || {}), ...value }
    memSettings.set(key, merged)
    return merged
}

export async function dbGetHeroBanners() {
    const saved = await dbGetStoreSettings('hero_banners')
    return mergeHeroSlides(saved)
}

export async function dbSetHeroBannerSlideImage(slideId, imageUrl = null) {
    if (!HERO_SLIDE_IDS.includes(slideId)) {
        const err = new Error('Hero banner slide not found')
        err.statusCode = 404
        err.code = 'SLIDE_NOT_FOUND'
        throw err
    }

    const defaultSlide = HERO_SLIDES.find((s) => s.id === slideId)
    const normalizedImage = imageUrl ? String(imageUrl).trim() : null
    const isReset = !normalizedImage || normalizedImage === defaultSlide.image

    const applyUpdate = (existingValue) => {
        const existingSlides = existingValue?.slides && typeof existingValue.slides === 'object' ? { ...existingValue.slides } : {}
        const previousImage = existingSlides[slideId]?.image || null
        if (isReset) {
            delete existingSlides[slideId]
        } else {
            existingSlides[slideId] = {
                image: normalizedImage,
                updatedAt: Date.now(),
            }
        }
        return {
            nextValue: { slides: existingSlides },
            previousImage,
        }
    }

    const prisma = await prismaOrNull()
    if (prisma) {
        const result = await prisma.$transaction(async (tx) => {
            const existingRow = await tx.storeSetting.findUnique({ where: { key: 'hero_banners' } })
            const { nextValue, previousImage } = applyUpdate(existingRow?.value || memSettings.get('hero_banners') || {})
            const savedRow = await tx.storeSetting.upsert({
                where: { key: 'hero_banners' },
                create: { key: 'hero_banners', value: nextValue },
                update: { value: nextValue },
            })
            memSettings.set('hero_banners', savedRow.value)
            return { savedValue: savedRow.value, previousImage }
        })
        const slides = mergeHeroSlides(result.savedValue)
        return {
            slides,
            updatedSlide: slides.find((s) => s.id === slideId),
            previousImage: result.previousImage,
        }
    }

    const { nextValue, previousImage } = applyUpdate(memSettings.get('hero_banners') || {})
    memSettings.set('hero_banners', nextValue)
    const slides = mergeHeroSlides(nextValue)
    return {
        slides,
        updatedSlide: slides.find((s) => s.id === slideId),
        previousImage,
    }
}

export { memPaymentMethods }
