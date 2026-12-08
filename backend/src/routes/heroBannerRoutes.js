/**
 * heroBannerRoutes.js — Public read-only endpoint for homepage hero carousel images.
 */

import { Router } from 'express'
import { dbGetHeroBanners } from '../services/db.service.js'

const router = Router()

router.get('/', async (_request, response, next) => {
  try {
    const slides = await dbGetHeroBanners()
    response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    response.setHeader('Pragma', 'no-cache')
    response.setHeader('Expires', '0')
    response.json({
      success: true,
      data: { slides },
    })
  } catch (error) {
    next(error)
  }
})

export default router
