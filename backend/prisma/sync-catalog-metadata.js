import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { bikeCompanies, partCategories } from '../../src/data/bikeData.js'

const prisma = new PrismaClient()

function norm(v) {
  return String(v || '').trim().toLowerCase()
}

try {
  // 1. Sync existing 11 Category rows
  const existingCategories = await prisma.category.findMany()
  let catsUpdated = 0
  for (let i = 0; i < partCategories.length; i++) {
    const cat = partCategories[i]
    const match = existingCategories.find((c) => norm(c.slug) === norm(cat.slug) || norm(c.name) === norm(cat.name))
    if (match) {
      await prisma.category.update({
        where: { id: match.id },
        data: {
          image: cat.image,
          description: cat.desc,
          sortOrder: i + 1,
        },
      })
      catsUpdated++
    } else {
      await prisma.category.create({
        data: {
          slug: cat.slug,
          name: cat.name,
          image: cat.image,
          description: cat.desc,
          sortOrder: i + 1,
        },
      })
      catsUpdated++
    }
  }

  // 2. Sync existing 19 BikeBrand & 158 BikeModel rows non-destructively
  const existingBrands = await prisma.bikeBrand.findMany({ include: { models: true } })
  let brandsUpdated = 0
  let modelsUpdated = 0

  for (const company of bikeCompanies) {
    const brandRow = existingBrands.find((b) => norm(b.name) === norm(company.name) || norm(b.slug) === norm(company.id))
    let brandId = brandRow?.id
    if (brandRow) {
      await prisma.bikeBrand.update({
        where: { id: brandRow.id },
        data: {
          slug: company.id,
          logo: company.logo,
          image: company.image,
          color: company.color,
          featuredModel: company.featuredModel,
        },
      })
      brandsUpdated++
    } else {
      const createdBrand = await prisma.bikeBrand.create({
        data: {
          slug: company.id,
          name: company.name,
          logo: company.logo,
          image: company.image,
          color: company.color,
          featuredModel: company.featuredModel,
        },
      })
      brandId = createdBrand.id
      brandsUpdated++
    }

    const brandModels = brandRow?.models || []
    for (const model of company.models) {
      const modelRow = brandModels.find((m) => norm(m.name) === norm(model.name) || norm(m.slug) === norm(model.id))
      if (modelRow) {
        await prisma.bikeModel.update({
          where: { id: modelRow.id },
          data: {
            slug: model.id,
            image: model.image,
            hasVerifiedImage: model.hasVerifiedImage !== false,
          },
        })
        modelsUpdated++
      } else {
        await prisma.bikeModel.create({
          data: {
            brandId,
            slug: model.id,
            name: model.name,
            image: model.image,
            hasVerifiedImage: model.hasVerifiedImage !== false,
          },
        })
        modelsUpdated++
      }
    }
  }

  console.log(JSON.stringify({ catsUpdated, brandsUpdated, modelsUpdated }))
} finally {
  await prisma.$disconnect()
}
