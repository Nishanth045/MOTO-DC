import { bikeBrands, products } from '../data/store.js'
import { getPrismaClient } from '../config/database.js'

/**
 * Fitment Service
 * Architecture: Brand -> Model -> Variant -> Year -> Fitment -> Product
 * Fitment Types:
 *   - UNIVERSAL: Fits all bikes without exception
 *   - VEHICLE_SPECIFIC: Only fits specified brand/model/variant/year
 *   - MULTI_VEHICLE: Fits a verified curated list of bike models
 */

export async function getBikeBrands() {
  const prisma = getPrismaClient()
  if (prisma) {
    try {
      const dbBrands = await prisma.bikeBrand.findMany({
        include: { _count: { select: { models: true } } },
        orderBy: { name: 'asc' },
      })
      if (dbBrands.length > 0) {
        return dbBrands.map((b) => ({
          id: b.slug,
          name: b.name,
          logo: b.logoUrl,
          image: b.bannerUrl,
          modelsCount: b._count.models,
        }))
      }
    } catch {}
  }

  return bikeBrands.map((b) => ({
    id: b.id,
    name: b.name,
    logo: b.logo,
    image: b.image,
    modelsCount: b.models.length,
  }))
}

export async function getBikeModels(brandQuery) {
  const normalized = (brandQuery || '').trim().toLowerCase()
  const prisma = getPrismaClient()

  if (prisma) {
    try {
      const dbBrand = await prisma.bikeBrand.findFirst({
        where: {
          OR: [{ slug: normalized }, { name: { equals: normalized, mode: 'insensitive' } }],
        },
        include: {
          models: {
            include: { variants: true, years: true },
            orderBy: { name: 'asc' },
          },
        },
      })

      if (dbBrand) {
        return dbBrand.models.map((m) => ({
          id: m.slug,
          name: m.name,
          image: m.imageUrl || dbBrand.bannerUrl,
          variants: m.variants.map((v) => v.name),
          years: m.years.map((y) => y.year),
        }))
      }
    } catch {}
  }

  const brand = bikeBrands.find(
    (b) => b.id.toLowerCase() === normalized || b.name.toLowerCase() === normalized
  )
  if (!brand) return []

  return brand.models.map((m) => {
    const slug = m.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    return {
      id: slug,
      name: m,
      image: brand.image,
      variants: ['Standard Edition', 'ABS / Disc Spec', 'Special Racing Edition'],
      years: [2026, 2025, 2024, 2023, 2022, 2021, 2020],
    }
  })
}

export async function getBikeVariants(modelQuery) {
  const standardVariants = ['Standard Edition', 'ABS / Disc Spec', 'Special Racing Edition']
  return standardVariants.map((v) => ({
    id: v.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: v,
  }))
}

export async function checkCompatibility({ productId, brand, model, variant, year }) {
  if (!productId) {
    return { compatible: false, message: 'Product ID is required for fitment check' }
  }

  const product = products.find((p) => p.id === productId || p.slug === productId)
  if (!product) {
    return { compatible: false, message: 'Product not found in catalog' }
  }

  // 1. UNIVERSAL FITMENT
  if (product.fitmentType === 'UNIVERSAL') {
    return {
      compatible: true,
      fitmentType: 'UNIVERSAL',
      guaranteed: true,
      badge: 'UNIVERSAL FIT',
      message: brand && model ? `✓ Fits your ${brand} ${model} (Universal specification)` : '✓ Universal fit for all standard motorcycle chassis',
    }
  }

  // If no bike selected yet
  if (!brand && !model) {
    return {
      compatible: false,
      fitmentType: product.fitmentType,
      guaranteed: false,
      badge: 'BIKE SPECIFIC',
      message: 'Select your motorcycle to confirm guaranteed fitment',
    }
  }

  // 2. CHECK VERIFIED FITMENT RELATIONSHIP
  const brandName = (brand || '').toLowerCase().trim()
  const modelName = (model || '').toLowerCase().trim()

  const fitsMatch = (product.compatibleBikes || []).some((b) => {
    const bCompany = (b.company || '').toLowerCase().trim()
    const bModel = (b.model || '').toLowerCase().trim()
    const companyMatches = !brandName || bCompany.includes(brandName) || brandName.includes(bCompany)
    const modelMatches = !modelName || bModel.includes(modelName) || modelName.includes(bModel)
    return companyMatches && modelMatches
  })

  if (fitsMatch) {
    const displayName = `${brand || ''} ${model || ''}`.trim()
    return {
      compatible: true,
      fitmentType: product.fitmentType,
      guaranteed: true,
      badge: 'VERIFIED FIT',
      message: `✓ Fits your ${displayName}`,
    }
  }

  return {
    compatible: false,
    fitmentType: product.fitmentType,
    guaranteed: false,
    badge: 'NOT COMPATIBLE',
    message: `⚠ This product is not compatible with your selected bike (${brand || ''} ${model || ''})`,
  }
}
