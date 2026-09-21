import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const products = [
    { slug: 'apex-carbon-fairing-kit', name: 'Apex Carbon Fairing Kit', brand: 'Moto DC', price: 128000, stock: 8 },
    { slug: 'titanium-akrapovic-exhaust', name: 'Titanium Akrapovic Exhaust', brand: 'Performance', price: 86000, stock: 5 },
    { slug: 'alpinestars-gp-leather-suit', name: 'Alpinestars GP Leather Suit', brand: 'Ride', price: 154000, stock: 3 },
]

await prisma.product.createMany({ data: products, skipDuplicates: true })
await prisma.$disconnect()
