import { query, memDb } from '../config/database.js'

export async function getCategories(req, res, next) {
  try {
    const categories = await query(
      `SELECT
         c.category_id,
         c.category_name,
         c.slug,
         c.description,
         c.parent_category_id,
         c.image_url,
         c.status,
         (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id AND p.status != 'INACTIVE') AS product_count
       FROM categories c
       ORDER BY c.parent_category_id ASC, c.category_name ASC`
    )

    // Build hierarchical tree
    const rootCategories = categories.filter(c => !c.parent_category_id)
    const subCategories = categories.filter(c => c.parent_category_id)

    const tree = rootCategories.map(parent => ({
      ...parent,
      subcategories: subCategories.filter(s => s.parent_category_id === parent.category_id),
    }))

    res.json({ success: true, data: categories, tree })
  } catch (err) {
    next(err)
  }
}

export async function createCategory(req, res, next) {
  try {
    const { category_name, name, description, parent_category_id, image_url, status = 'ACTIVE' } = req.body
    const finalName = category_name || name

    if (!finalName) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_FAILED', message: 'Category name is required' } })
    }

    const slug = finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')

    const result = await query(
      `INSERT INTO categories (category_name, slug, description, parent_category_id, image_url, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [finalName, slug, description || '', parent_category_id || null, image_url || null, status]
    )

    const categoryId = result.insertId || memDb.categories.length + 1
    if (!result.insertId) {
      memDb.categories.push({
        category_id: categoryId,
        category_name: finalName,
        slug,
        description,
        parent_category_id: parent_category_id || null,
        image_url: image_url || null,
        status,
        created_at: new Date(),
      })
    }

    res.status(201).json({ success: true, message: 'Category created', data: { category_id: categoryId, slug, category_name: finalName } })
  } catch (err) {
    next(err)
  }
}

export async function updateCategory(req, res, next) {
  try {
    const { id } = req.params
    const { category_name, name, description, parent_category_id, image_url, status } = req.body
    const finalName = category_name || name

    await query(
      `UPDATE categories
       SET category_name = COALESCE(?, category_name),
           description = COALESCE(?, description),
           parent_category_id = ?,
           image_url = COALESCE(?, image_url),
           status = COALESCE(?, status)
       WHERE category_id = ?`,
      [finalName || null, description || null, parent_category_id || null, image_url || null, status || null, id]
    )

    const memCat = memDb.categories.find(c => c.category_id == id)
    if (memCat) {
      if (finalName) memCat.category_name = finalName
      if (description !== undefined) memCat.description = description
      if (image_url) memCat.image_url = image_url
      if (status) memCat.status = status
    }

    res.json({ success: true, message: 'Category updated' })
  } catch (err) {
    next(err)
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params

    // Check if products exist in category
    const productsInCat = await query(`SELECT COUNT(*) AS total FROM products WHERE category_id = ?`, [id])
    const count = Number(productsInCat[0]?.total || 0)

    if (count > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CATEGORY_NOT_EMPTY',
          message: `Cannot delete category containing ${count} products. Reassign or remove products first.`,
        },
      })
    }

    await query(`DELETE FROM categories WHERE category_id = ?`, [id])
    const idx = memDb.categories.findIndex(c => c.category_id == id)
    if (idx !== -1) memDb.categories.splice(idx, 1)

    res.json({ success: true, message: 'Category deleted successfully' })
  } catch (err) {
    next(err)
  }
}
