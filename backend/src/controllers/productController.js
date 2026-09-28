import { query, memDb, transaction } from '../config/database.js'

export async function getProducts(req, res, next) {
  try {
    const { search, category, status, minPrice, maxPrice, stock, sort = 'newest', page = 1, limit = 20 } = req.query
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10)

    let whereClause = 'WHERE 1=1'
    const params = []

    if (search) {
      whereClause += ' AND (p.product_name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)'
      const term = `%${search}%`
      params.push(term, term, term)
    }

    if (category && category !== 'ALL') {
      whereClause += ' AND (c.slug = ? OR c.category_id = ?)'
      params.push(category, category)
    }

    if (status) {
      whereClause += ' AND p.status = ?'
      params.push(status)
    }

    if (stock === 'low') {
      whereClause += ' AND p.stock_quantity <= 5 AND p.stock_quantity > 0'
    } else if (stock === 'out') {
      whereClause += ' AND p.stock_quantity = 0'
    }

    let orderClause = 'ORDER BY p.created_at DESC'
    if (sort === 'price_asc') orderClause = 'ORDER BY p.price ASC'
    if (sort === 'price_desc') orderClause = 'ORDER BY p.price DESC'
    if (sort === 'name_asc') orderClause = 'ORDER BY p.product_name ASC'

    const countSql = `SELECT COUNT(*) AS total FROM products p LEFT JOIN categories c ON p.category_id = c.category_id ${whereClause}`
    const totalRes = await query(countSql, params)
    const total = Number(totalRes[0]?.total || 0)

    const listSql = `
      SELECT
        p.product_id,
        p.category_id,
        c.category_name,
        c.slug AS category_slug,
        p.sku,
        p.product_name,
        p.slug,
        p.description,
        p.price,
        p.stock_quantity,
        p.status,
        p.brand,
        p.created_at,
        p.updated_at,
        (
          SELECT image_url
          FROM product_images pi
          WHERE pi.product_id = p.product_id
          ORDER BY pi.is_primary DESC, pi.display_order ASC
          LIMIT 1
        ) AS image_url
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.category_id
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `

    const items = await query(listSql, [...params, parseInt(limit, 10), offset])

    res.json({
      success: true,
      data: {
        items,
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getProductById(req, res, next) {
  try {
    const { id } = req.params
    const rows = await query(
      `SELECT p.*, c.category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.category_id
       WHERE p.product_id = ? OR p.slug = ?
       LIMIT 1`,
      [id, id]
    )

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } })
    }

    const product = rows[0]
    const images = await query(
      `SELECT * FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, display_order ASC`,
      [product.product_id]
    )
    product.images = images

    res.json({ success: true, data: product })
  } catch (err) {
    next(err)
  }
}

export async function createProduct(req, res, next) {
  try {
    const {
      product_name,
      name,
      sku,
      category_id,
      brand,
      description,
      price,
      stock_quantity,
      stock,
      status = 'ACTIVE',
      images = [],
    } = req.body

    const finalName = product_name || name
    const finalPrice = parseFloat(price)
    const finalStock = parseInt(stock_quantity !== undefined ? stock_quantity : stock, 10) || 0

    if (!finalName || !sku || !category_id || isNaN(finalPrice) || finalPrice < 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_FAILED', message: 'Product name, SKU, Category, and valid non-negative Price are required' },
      })
    }

    const slug = finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + `-${Date.now().toString().slice(-4)}`
    const calculatedStatus = finalStock === 0 ? 'OUT_OF_STOCK' : status

    const result = await query(
      `INSERT INTO products (category_id, sku, product_name, slug, description, price, stock_quantity, status, brand)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [category_id, sku, finalName, slug, description || '', finalPrice, finalStock, calculatedStatus, brand || 'Moto DC Pitshop']
    )

    const productId = result.insertId || memDb.products.length + 1

    // If memory fallback
    if (!result.insertId) {
      memDb.products.push({
        product_id: productId,
        category_id: parseInt(category_id, 10),
        sku,
        product_name: finalName,
        slug,
        description,
        price: finalPrice,
        stock_quantity: finalStock,
        status: calculatedStatus,
        brand: brand || 'Moto DC Pitshop',
        created_at: new Date(),
      })
    }

    // Insert images if provided
    if (Array.isArray(images) && images.length > 0) {
      for (let i = 0; i < images.length; i++) {
        const imgUrl = typeof images[i] === 'string' ? images[i] : images[i].url
        await query(
          `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, display_order)
           VALUES (?, ?, ?, ?, ?)`,
          [productId, imgUrl, finalName, i === 0, i + 1]
        )
      }
    }

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product_id: productId, slug, product_name: finalName },
    })
  } catch (err) {
    if (err.message && err.message.includes('Duplicate entry')) {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE_SKU', message: 'SKU or slug already exists' } })
    }
    next(err)
  }
}

export async function updateProduct(req, res, next) {
  try {
    const { id } = req.params
    const {
      product_name,
      name,
      sku,
      category_id,
      brand,
      description,
      price,
      stock_quantity,
      stock,
      status,
    } = req.body

    const existing = await query(`SELECT * FROM products WHERE product_id = ?`, [id])
    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } })
    }

    const current = existing[0]
    const updatedName = product_name || name || current.product_name
    const updatedPrice = price !== undefined ? parseFloat(price) : current.price
    const updatedStock = (stock_quantity !== undefined ? parseInt(stock_quantity, 10) : stock !== undefined ? parseInt(stock, 10) : current.stock_quantity)
    let updatedStatus = status || current.status
    if (updatedStock === 0) updatedStatus = 'OUT_OF_STOCK'
    else if (updatedStock > 0 && updatedStatus === 'OUT_OF_STOCK') updatedStatus = 'ACTIVE'

    await query(
      `UPDATE products
       SET product_name = ?, sku = COALESCE(?, sku), category_id = COALESCE(?, category_id),
           brand = COALESCE(?, brand), description = COALESCE(?, description),
           price = ?, stock_quantity = ?, status = ?
       WHERE product_id = ?`,
      [updatedName, sku, category_id, brand, description, updatedPrice, updatedStock, updatedStatus, id]
    )

    // Update in memory fallback if active
    const memProd = memDb.products.find(p => p.product_id == id)
    if (memProd) {
      memProd.product_name = updatedName
      memProd.price = updatedPrice
      memProd.stock_quantity = updatedStock
      memProd.status = updatedStatus
      if (brand) memProd.brand = brand
      if (category_id) memProd.category_id = category_id
    }

    res.json({ success: true, message: 'Product updated successfully' })
  } catch (err) {
    next(err)
  }
}

export async function updateProductStock(req, res, next) {
  try {
    const { id } = req.params
    const { stock_quantity, stock } = req.body
    const quantity = parseInt(stock_quantity !== undefined ? stock_quantity : stock, 10)

    if (isNaN(quantity) || quantity < 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STOCK', message: 'Valid non-negative stock quantity required' } })
    }

    const status = quantity === 0 ? 'OUT_OF_STOCK' : 'ACTIVE'
    await query(`UPDATE products SET stock_quantity = ?, status = ? WHERE product_id = ?`, [quantity, status, id])

    const memProd = memDb.products.find(p => p.product_id == id)
    if (memProd) {
      memProd.stock_quantity = quantity
      memProd.status = status
    }

    res.json({ success: true, message: 'Stock quantity updated', data: { product_id: id, stock_quantity: quantity, status } })
  } catch (err) {
    next(err)
  }
}

export async function updateProductStatus(req, res, next) {
  try {
    const { id } = req.params
    const { status } = req.body
    if (!['ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Status must be ACTIVE, INACTIVE, or OUT_OF_STOCK' } })
    }

    await query(`UPDATE products SET status = ? WHERE product_id = ?`, [status, id])
    const memProd = memDb.products.find(p => p.product_id == id)
    if (memProd) memProd.status = status

    res.json({ success: true, message: `Product status changed to ${status}` })
  } catch (err) {
    next(err)
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const { id } = req.params
    // Soft delete / deactivation preferred
    await query(`UPDATE products SET status = 'INACTIVE' WHERE product_id = ?`, [id])
    const memProd = memDb.products.find(p => p.product_id == id)
    if (memProd) memProd.status = 'INACTIVE'

    res.json({ success: true, message: 'Product deactivated successfully' })
  } catch (err) {
    next(err)
  }
}

export async function uploadImages(req, res, next) {
  try {
    const { id } = req.params
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'NO_FILES', message: 'No images provided' } })
    }

    const uploaded = []
    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i]
      const imageUrl = `/uploads/products/${file.filename}`
      const isPrimary = i === 0

      const result = await query(
        `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, display_order)
         VALUES (?, ?, ?, ?, ?)`,
        [id, imageUrl, file.originalname, isPrimary, i + 1]
      )
      uploaded.push({ image_id: result.insertId, image_url: imageUrl, is_primary: isPrimary })
    }

    res.status(201).json({ success: true, message: 'Images uploaded successfully', data: uploaded })
  } catch (err) {
    next(err)
  }
}

export async function deleteProductImage(req, res, next) {
  try {
    const { id, imageId } = req.params
    await query(`DELETE FROM product_images WHERE image_id = ? AND product_id = ?`, [imageId, id])
    res.json({ success: true, message: 'Image deleted successfully' })
  } catch (err) {
    next(err)
  }
}
