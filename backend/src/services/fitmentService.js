import { getPrisma } from '../data/prisma.js'
import { products as memProducts } from '../data/store.js'
import { bikeCompanies } from '../../../src/data/bikeData.js'

function norm(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export async function getBikeBrands() {
  const prisma = await getPrisma()
  if (prisma) {
    const dbBrands = await prisma.bikeBrand.findMany({
      include: { _count: { select: { models: true } } },
      orderBy: { name: 'asc' },
    })
    return dbBrands.map((b) => ({
      id: b.slug || b.id,
      dbId: b.id,
      slug: b.slug || b.id,
      name: b.name,
      logo: b.logo || `/brands/${b.slug || b.id}.jpg`,
      image: b.image || `/images/bikes/${b.slug || b.id}.webp`,
      color: b.color || '#142D4E',
      featuredModel: b.featuredModel || '',
      modelsCount: b._count.models,
    }))
  }

  return bikeCompanies.map((b) => ({
    id: b.id,
    slug: b.id,
    name: b.name,
    logo: b.logo,
    image: b.image,
    color: b.color,
    featuredModel: b.featuredModel,
    modelsCount: b.models.length,
  }))
}

export async function getBikeModels(brandQuery) {
  const raw = String(brandQuery || '').trim()
  const prisma = await getPrisma()

  if (prisma) {
    const dbBrand = await prisma.bikeBrand.findFirst({
      where: {
        OR: [
          { slug: { equals: raw, mode: 'insensitive' } },
          { id: raw },
          { name: { equals: raw, mode: 'insensitive' } },
        ],
      },
      include: {
        models: { orderBy: { name: 'asc' } },
      },
    })

    if (dbBrand) {
      return dbBrand.models.map((m) => ({
        id: m.slug || m.id,
        dbId: m.id,
        slug: m.slug || m.id,
        name: m.name,
        image: m.image || '/images/bikes/placeholder.webp',
        hasVerifiedImage: m.hasVerifiedImage !== false,
        variants: m.variants || [],
      }))
    }
    return []
  }

  const normalized = raw.toLowerCase()
  const brand = bikeCompanies.find(
    (b) => b.id.toLowerCase() === normalized || b.name.toLowerCase() === normalized
  )
  if (!brand) return []

  return brand.models.map((m) => ({
    id: m.id,
    slug: m.id,
    name: m.name,
    image: m.image,
    hasVerifiedImage: m.hasVerifiedImage !== false,
    variants: [],
  }))
}

export async function checkCompatibility({ productId, brand, model, variant, year }) {
  if (!productId) {
    return { compatible: false, message: 'Product ID is required for fitment check' }
  }

  const prisma = await getPrisma()
  if (prisma) {
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: productId }, { slug: productId }], isDeleted: false },
      include: {
        fitments: {
          include: { bikeModel: { include: { brand: true } } },
        },
      },
    })

    if (!product) {
      return { compatible: false, message: 'Product not found in catalog' }
    }

    if (product.fitmentType === 'UNIVERSAL') {
      return {
        compatible: true,
        fitmentType: 'UNIVERSAL',
        guaranteed: true,
        badge: 'UNIVERSAL FIT',
        message: brand && model
          ? `Fits your ${brand} ${model} (Universal specification)`
          : 'Universal fit for compatible motorcycles',
      }
    }

    if (!brand && !model) {
      return {
        compatible: false,
        fitmentType: product.fitmentType,
        guaranteed: false,
        message: 'Select your motorcycle to confirm guaranteed fitment',
      }
    }

    const reqBrand = norm(brand)
    const reqModel = norm(model)
    const reqVariant = norm(variant)
    const reqYear = year ? Number(year) : null

    const fitsMatch = product.fitments.some((f) => {
      const fBrand = norm(f.bikeModel?.brand?.name)
      const fBrandSlug = norm(f.bikeModel?.brand?.slug)
      const fModel = norm(f.bikeModel?.name)
      const fModelSlug = norm(f.bikeModel?.slug)

      const brandOk = !reqBrand || fBrand === reqBrand || fBrandSlug === reqBrand
      const modelOk = !reqModel || fModel === reqModel || fModelSlug === reqModel
      const yearOk = !reqYear || Number.isNaN(reqYear) || (
        (f.yearFrom == null || reqYear >= f.yearFrom) &&
        (f.yearTo == null || reqYear <= f.yearTo)
      )
      const variantOk = !reqVariant || !f.variant || norm(f.variant) === reqVariant
      return brandOk && modelOk && yearOk && variantOk
    })

    if (fitsMatch) {
      return {
        compatible: true,
        fitmentType: product.fitmentType,
        guaranteed: true,
        badge: 'VERIFIED FIT',
        message: `Verified fit for your ${`${brand || ''} ${model || ''}`.trim()}`,
      }
    }

    return {
      compatible: false,
      fitmentType: product.fitmentType,
      guaranteed: false,
      badge: 'NOT COMPATIBLE',
      message: `Not compatible with ${`${brand || ''} ${model || ''}`.trim()}`,
    }
  }

  // Fallback for offline tests
  const product = memProducts.find((p) => p.id === productId && !p.isDeleted)
  if (!product) {
    return { compatible: false, message: 'Product not found in catalog' }
  }
  if (product.fitmentType === 'UNIVERSAL') {
    return {
      compatible: true,
      fitmentType: 'UNIVERSAL',
      guaranteed: true,
      badge: 'UNIVERSAL FIT',
      message: brand && model ? `Fits your ${brand} ${model} (Universal specification)` : 'Universal fit',
    }
  }
  if (!brand && !model) {
    return {
      compatible: false,
      fitmentType: product.fitmentType || 'VEHICLE_SPECIFIC',
      guaranteed: false,
      message: 'Select your motorcycle to confirm guaranteed fitment',
    }
  }

  const brandName = norm(brand)
  const modelName = norm(model)
  const targetVariant = norm(variant)
  const targetYear = String(year || '').trim()

  const fitsMatch = (product.compatibleBikes || []).some((b) => {
    const companyMatches = !brandName || norm(b.company) === brandName
    const modelMatches = !modelName || norm(b.model) === modelName
    let yearMatches = true
    if (targetYear) {
      if (b.year !== undefined && b.year !== null && b.year !== '') {
        yearMatches = String(b.year).trim() === targetYear
      } else if (Array.isArray(b.years) && b.years.length > 0) {
        yearMatches = b.years.some((y) => String(y).trim() === targetYear)
      }
    }
    let variantMatches = true
    if (targetVariant) {
      if (b.variant) variantMatches = norm(b.variant) === targetVariant
      else if (Array.isArray(b.variants) && b.variants.length > 0) {
        variantMatches = b.variants.some((v) => norm(v) === targetVariant)
      }
    }
    return companyMatches && modelMatches && yearMatches && variantMatches
  })

  return fitsMatch
    ? {
        compatible: true,
        fitmentType: product.fitmentType || 'VEHICLE_SPECIFIC',
        guaranteed: true,
        badge: 'VERIFIED FIT',
        message: `Fits your ${`${brand || ''} ${model || ''}`.trim()}`,
      }
    : {
        compatible: false,
        fitmentType: product.fitmentType || 'VEHICLE_SPECIFIC',
        guaranteed: false,
        badge: 'NOT COMPATIBLE',
        message: `This product is not compatible with ${`${brand || ''} ${model || ''}`.trim()}`,
      }
}
