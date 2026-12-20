import { Router } from 'express'
import { getPrisma } from '../data/prisma.js'
import { dbGetProducts } from '../services/db.service.js'
import { checkCompatibility } from '../services/fitmentService.js'
import { bikeCompanies } from '../../../src/data/bikeData.js'

const router = Router()

function mapCompanyFallback(c) {
  return {
    id: c.id,
    slug: c.id,
    name: c.name,
    logo: c.logo,
    image: c.image,
    color: c.color,
    featuredModel: c.featuredModel,
    modelsCount: c.models.length,
    models: c.models.map((m) => ({
      id: m.id,
      slug: m.id,
      name: m.name,
      image: m.image,
      hasVerifiedImage: m.hasVerifiedImage !== false,
      variants: [],
    })),
  }
}

function mapDbBrand(b) {
  const models = Array.isArray(b.models)
    ? b.models.map((m) => ({
        id: m.slug || m.id,
        dbId: m.id,
        slug: m.slug || m.id,
        name: m.name,
        image: m.image || '/images/bikes/placeholder.webp',
        hasVerifiedImage: m.hasVerifiedImage !== false,
        variants: m.variants || [],
      }))
    : undefined

  return {
    id: b.slug || b.id,
    dbId: b.id,
    slug: b.slug || b.id,
    name: b.name,
    logo: b.logo || `/brands/${b.slug || b.id}.jpg`,
    image: b.image || `/images/bikes/${b.slug || b.id}.webp`,
    color: b.color || '#142D4E',
    featuredModel: b.featuredModel || '',
    modelsCount: b._count?.models ?? models?.length ?? 0,
    ...(models ? { models } : {}),
  }
}

router.get('/brands', async (request, response, next) => {
  try {
    const includeModels = request.query.includeModels !== 'false'
    const prisma = await getPrisma()
    if (prisma) {
      const rows = await prisma.bikeBrand.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { models: true } },
          ...(includeModels ? { models: { orderBy: { name: 'asc' } } } : {}),
        },
      })
      return response.json({ success: true, data: rows.map(mapDbBrand) })
    }
    return response.json({ success: true, data: bikeCompanies.map(mapCompanyFallback) })
  } catch (error) {
    next(error)
  }
})

router.get('/brands/:brandId', async (request, response, next) => {
  try {
    const key = String(request.params.brandId || '').trim()
    const prisma = await getPrisma()
    if (prisma) {
      const brand = await prisma.bikeBrand.findFirst({
        where: {
          OR: [
            { slug: key },
            { id: key },
            { name: { equals: key.replace(/-/g, ' '), mode: 'insensitive' } },
          ],
        },
        include: { models: { orderBy: { name: 'asc' } }, _count: { select: { models: true } } },
      })
      if (!brand) {
        return response.status(404).json({ success: false, error: { code: 'BRAND_NOT_FOUND', message: 'Bike brand not found' } })
      }
      return response.json({ success: true, data: mapDbBrand(brand) })
    }

    const company = bikeCompanies.find(
      (c) => c.id === key || c.name.toLowerCase().replace(/\s+/g, '-') === key.toLowerCase()
    )
    if (!company) {
      return response.status(404).json({ success: false, error: { code: 'BRAND_NOT_FOUND', message: 'Bike brand not found' } })
    }
    return response.json({ success: true, data: mapCompanyFallback(company) })
  } catch (error) {
    next(error)
  }
})

router.get('/brands/:brandId/models', async (request, response, next) => {
  try {
    const key = String(request.params.brandId || '').trim()
    const prisma = await getPrisma()
    if (prisma) {
      const brand = await prisma.bikeBrand.findFirst({
        where: { OR: [{ slug: key }, { id: key }, { name: { equals: key, mode: 'insensitive' } }] },
        include: { models: { orderBy: { name: 'asc' } } },
      })
      if (!brand) {
        return response.status(404).json({ success: false, error: { code: 'BRAND_NOT_FOUND', message: 'Bike brand not found' } })
      }
      return response.json({ success: true, data: mapDbBrand(brand).models || [] })
    }

    const company = bikeCompanies.find((c) => c.id === key || c.name.toLowerCase() === key.toLowerCase())
    if (!company) {
      return response.status(404).json({ success: false, error: { code: 'BRAND_NOT_FOUND', message: 'Bike brand not found' } })
    }
    return response.json({ success: true, data: mapCompanyFallback(company).models })
  } catch (error) {
    next(error)
  }
})

router.get('/models', async (request, response, next) => {
  try {
    const brandKey = String(request.query.brand || request.query.brandId || '').trim()
    const search = String(request.query.search || '').trim()
    const prisma = await getPrisma()
    if (prisma) {
      const where = {}
      if (brandKey) {
        where.brand = { OR: [{ slug: brandKey }, { id: brandKey }, { name: { equals: brandKey, mode: 'insensitive' } }] }
      }
      if (search) {
        where.name = { contains: search, mode: 'insensitive' }
      }
      const models = await prisma.bikeModel.findMany({
        where,
        include: { brand: true },
        orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
      })
      return response.json({
        success: true,
        data: models.map((m) => ({
          id: m.slug || m.id,
          dbId: m.id,
          slug: m.slug || m.id,
          name: m.name,
          image: m.image || '/images/bikes/placeholder.webp',
          hasVerifiedImage: m.hasVerifiedImage !== false,
          variants: m.variants || [],
          brand: { id: m.brand.slug || m.brand.id, dbId: m.brand.id, name: m.brand.name },
        })),
      })
    }

    const items = []
    for (const c of bikeCompanies) {
      if (brandKey && c.id !== brandKey && c.name.toLowerCase() !== brandKey.toLowerCase()) continue
      for (const m of c.models) {
        if (search && !m.name.toLowerCase().includes(search.toLowerCase())) continue
        items.push({ ...m, slug: m.id, brand: { id: c.id, name: c.name } })
      }
    }
    return response.json({ success: true, data: items })
  } catch (error) {
    next(error)
  }
})

router.get('/models/:modelId/parts', async (request, response, next) => {
  try {
    const { company, year, variant, category, page, limit } = request.query
    const result = await dbGetProducts({
      company: company || undefined,
      model: request.params.modelId,
      year: year || undefined,
      variant: variant || undefined,
      category: category || undefined,
      page,
      limit,
    })
    response.json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
})

router.get('/fitment/check', async (request, response, next) => {
  try {
    const { productId, brand, model, year, variant } = request.query
    const result = await checkCompatibility({ productId, brand, model, year, variant })
    response.json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
})

router.post('/fitment/check', async (request, response, next) => {
  try {
    const { productId, brand, model, year, variant } = request.body || {}
    const result = await checkCompatibility({ productId, brand, model, year, variant })
    response.json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
})

export default router
