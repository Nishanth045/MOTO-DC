import { Router } from 'express'
import { getPrisma } from '../data/prisma.js'
import { partCategories } from '../../../src/data/bikeData.js'

const router = Router()

router.get('/', async (_request, response, next) => {
  try {
    const prisma = await getPrisma()
    if (prisma) {
      const categories = await prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: {
            select: {
              products: { where: { isDeleted: false, status: 'ACTIVE' } },
            },
          },
        },
      })
      return response.json({
        success: true,
        data: categories.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          description: c.description || '',
          desc: c.description || '',
          image: c.image || `/images/categories/${c.slug}.webp`,
          sortOrder: c.sortOrder,
          productCount: c._count?.products ?? 0,
        })),
      })
    }

    return response.json({
      success: true,
      data: partCategories.map((c, idx) => ({
        id: c.slug,
        slug: c.slug,
        name: c.name,
        description: c.desc,
        desc: c.desc,
        image: c.image,
        sortOrder: idx + 1,
        productCount: 0,
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/:slug', async (request, response, next) => {
  try {
    const slug = String(request.params.slug || '').trim().toLowerCase()
    const prisma = await getPrisma()
    if (prisma) {
      const category = await prisma.category.findFirst({
        where: { OR: [{ slug }, { id: request.params.slug }] },
        include: {
          _count: { select: { products: { where: { isDeleted: false, status: 'ACTIVE' } } } },
        },
      })
      if (!category) {
        return response.status(404).json({
          success: false,
          error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found' },
        })
      }
      return response.json({
        success: true,
        data: {
          id: category.id,
          slug: category.slug,
          name: category.name,
          description: category.description || '',
          image: category.image || `/images/categories/${category.slug}.webp`,
          sortOrder: category.sortOrder,
          productCount: category._count?.products ?? 0,
        },
      })
    }

    const cat = partCategories.find((c) => c.slug === slug || c.aliases?.includes(slug))
    if (!cat) {
      return response.status(404).json({
        success: false,
        error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found' },
      })
    }
    return response.json({ success: true, data: { id: cat.slug, ...cat } })
  } catch (error) {
    next(error)
  }
})

export default router
