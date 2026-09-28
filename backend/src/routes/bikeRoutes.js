import { Router } from 'express'
import {
  getBikeBrands,
  getBikeModels,
  getBikeVariants,
  checkCompatibility,
} from '../services/fitmentService.js'

export const bikeRouter = Router()
export const fitmentRouter = Router()

// GET /api/v1/bikes/brands
bikeRouter.get('/brands', async (req, res, next) => {
  try {
    const brands = await getBikeBrands()
    res.json({ success: true, data: brands })
  } catch (err) {
    next(err)
  }
})

// GET /api/v1/bikes/models?brand=yamaha
bikeRouter.get('/models', async (req, res, next) => {
  try {
    const brand = req.query.brand || req.query.brandId
    const models = await getBikeModels(brand)
    res.json({ success: true, data: models })
  } catch (err) {
    next(err)
  }
})

// GET /api/v1/bikes/variants?model=r15-v4
bikeRouter.get('/variants', async (req, res, next) => {
  try {
    const model = req.query.model || req.query.modelId
    const variants = await getBikeVariants(model)
    res.json({ success: true, data: variants })
  } catch (err) {
    next(err)
  }
})

// GET /api/v1/fitment (or /api/v1/fitment/check)
fitmentRouter.get('/', async (req, res, next) => {
  try {
    const { productId, brand, model, variant, year } = req.query
    if (productId) {
      const result = await checkCompatibility({ productId, brand, model, variant, year })
      return res.json({ success: true, data: result })
    }
    // Return all compatible products matching the brand/model or universal fitment
    const { products } = await import('../data/store.js')
    const bBrand = (brand || '').toLowerCase().trim()
    const bModel = (model || '').toLowerCase().trim()
    const compatibleProducts = products.filter((p) => {
      if (p.fitmentType === 'UNIVERSAL') return true
      return (p.compatibleBikes || []).some((b) => {
        const cMatches = !bBrand || (b.company || '').toLowerCase().includes(bBrand)
        const mMatches = !bModel || (b.model || '').toLowerCase().includes(bModel)
        return cMatches && mMatches
      })
    })
    res.json({
      success: true,
      data: {
        brand,
        model,
        compatibleCount: compatibleProducts.length,
        compatibleProducts,
      },
    })
  } catch (err) {
    next(err)
  }
})

fitmentRouter.get('/check', async (req, res, next) => {
  try {
    const { productId, brand, model, variant, year } = req.query
    const result = await checkCompatibility({ productId, brand, model, variant, year })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
})
