import { query, transaction, memDb } from '../config/database.js'

export async function getOrders(req, res, next) {
  try {
    const { search, status, paymentStatus, page = 1, limit = 20 } = req.query
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10)

    let whereClause = 'WHERE 1=1'
    const params = []

    if (search) {
      whereClause += ' AND (o.order_number LIKE ? OR o.shipping_name LIKE ? OR o.shipping_phone LIKE ?)'
      const term = `%${search}%`
      params.push(term, term, term)
    }

    if (status && status !== 'ALL') {
      whereClause += ' AND o.order_status = ?'
      params.push(status)
    }

    if (paymentStatus && paymentStatus !== 'ALL') {
      whereClause += ' AND o.payment_status = ?'
      params.push(paymentStatus)
    }

    const countRes = await query(`SELECT COUNT(*) AS total FROM orders o ${whereClause}`, params)
    const total = Number(countRes[0]?.total || 0)

    const orders = await query(
      `SELECT
         o.*,
         u.email AS user_email,
         u.username AS user_name,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS items_count
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.user_id
       ${whereClause}
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    )

    res.json({
      success: true,
      data: {
        items: orders,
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

export async function getOrderById(req, res, next) {
  try {
    const { id } = req.params
    const rows = await query(`SELECT * FROM orders WHERE order_id = ? OR order_number = ?`, [id, id])
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Order not found' } })
    }

    const order = rows[0]
    const items = await query(`SELECT * FROM order_items WHERE order_id = ?`, [order.order_id])
    order.items = items

    res.json({ success: true, data: order })
  } catch (err) {
    next(err)
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const { id } = req.params
    const { status } = req.body

    const validStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Invalid order status' } })
    }

    const existingRows = await query(`SELECT * FROM orders WHERE order_id = ?`, [id])
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Order not found' } })
    }
    const currentOrder = existingRows[0]

    // If transitioning to CONFIRMED for the first time, deduct inventory atomically in transaction
    if (status === 'CONFIRMED' && currentOrder.order_status !== 'CONFIRMED' && currentOrder.order_status !== 'PROCESSING' && currentOrder.order_status !== 'SHIPPED' && currentOrder.order_status !== 'DELIVERED') {
      await transaction(async (tx) => {
        const items = await tx.query(`SELECT * FROM order_items WHERE order_id = ?`, [id])
        for (const item of items) {
          if (item.product_id) {
            // Verify stock
            const prodRows = await tx.query(`SELECT stock_quantity FROM products WHERE product_id = ? FOR UPDATE`, [item.product_id])
            if (prodRows.length > 0) {
              const currentStock = prodRows[0].stock_quantity
              if (currentStock < item.quantity) {
                throw new Error(`Insufficient stock for product ${item.product_name} (Only ${currentStock} remaining).`)
              }
              const newStock = currentStock - item.quantity
              const newStatus = newStock === 0 ? 'OUT_OF_STOCK' : 'ACTIVE'

              await tx.query(
                `UPDATE products SET stock_quantity = ?, status = ? WHERE product_id = ?`,
                [newStock, newStatus, item.product_id]
              )

              // Update in memory fallback
              const memProd = memDb.products.find(p => p.product_id == item.product_id)
              if (memProd) {
                memProd.stock_quantity = newStock
                memProd.status = newStatus
              }
            }
          }
        }

        await tx.query(`UPDATE orders SET order_status = ? WHERE order_id = ?`, [status, id])
      })
    } else {
      await query(`UPDATE orders SET order_status = ? WHERE order_id = ?`, [status, id])
    }

    const memOrd = memDb.orders.find(o => o.order_id == id)
    if (memOrd) memOrd.order_status = status

    res.json({ success: true, message: `Order status updated to ${status}` })
  } catch (err) {
    next(err)
  }
}

export async function updateOrderPayment(req, res, next) {
  try {
    const { id } = req.params
    const { payment_status, paymentStatus } = req.body
    const finalStatus = payment_status || paymentStatus

    const validStatuses = ['PENDING', 'PAID', 'FAILED', 'REFUNDED']
    if (!validStatuses.includes(finalStatus)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Invalid payment status' } })
    }

    await query(`UPDATE orders SET payment_status = ? WHERE order_id = ?`, [finalStatus, id])
    const memOrd = memDb.orders.find(o => o.order_id == id)
    if (memOrd) memOrd.payment_status = finalStatus

    res.json({ success: true, message: `Payment status updated to ${finalStatus}` })
  } catch (err) {
    next(err)
  }
}

export async function createOrder(req, res, next) {
  try {
    const {
      items = [],
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city,
      shipping_state,
      shipping_postal_code,
      payment_method = 'UPI',
    } = req.body

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'EMPTY_CART', message: 'Order must contain items' } })
    }

    const userId = req.user ? req.user.userId : null
    const orderNumber = `ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`

    let subtotal = 0
    items.forEach(i => {
      subtotal += (parseFloat(i.price) || 0) * (parseInt(i.quantity, 10) || 1)
    })
    const taxAmount = +(subtotal * 0.18).toFixed(2)
    const shippingFee = subtotal > 2000 ? 0 : 150
    const totalAmount = +(subtotal + taxAmount + shippingFee).toFixed(2)

    const result = await query(
      `INSERT INTO orders (
         order_number, user_id, subtotal, shipping_fee, tax_amount, discount_amount, total_amount,
         order_status, payment_status, payment_method, shipping_name, shipping_phone,
         shipping_address, shipping_city, shipping_state, shipping_postal_code
       ) VALUES (?, ?, ?, ?, ?, 0, ?, 'PENDING', 'PENDING', ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber, userId, subtotal, shippingFee, taxAmount, totalAmount,
        payment_method, shipping_name || 'Guest Rider', shipping_phone || '9876543210',
        shipping_address || 'Address', shipping_city || 'Chennai', shipping_state || 'Tamil Nadu',
        shipping_postal_code || '600001',
      ]
    )

    const orderId = result.insertId || memDb.orders.length + 1

    for (const item of items) {
      const unitPrice = parseFloat(item.price) || 0
      const qty = parseInt(item.quantity, 10) || 1
      await query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, item.product_id || item.id, item.name || item.product_name, qty, unitPrice, unitPrice * qty]
      )
    }

    res.status(201).json({
      success: true,
      message: 'Order created',
      data: { order_id: orderId, order_number: orderNumber, total_amount: totalAmount },
    })
  } catch (err) {
    next(err)
  }
}
