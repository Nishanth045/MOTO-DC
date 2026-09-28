import { Router } from 'express'
import {
  getOrders,
  getOrderById,
  updateOrderStatus,
  updateOrderPayment,
  createOrder,
} from '../controllers/orderController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireAdmin, requireManager } from '../middleware/admin.js'

// Customer router (mounted at /api/orders)
export const publicOrderRouter = Router()
publicOrderRouter.post('/', createOrder)

// Admin router (mounted at /api/admin/orders)
export const adminOrderRouter = Router()
adminOrderRouter.use(authenticateUser, requireManager)

adminOrderRouter.get('/', getOrders)
adminOrderRouter.get('/:id', getOrderById)
adminOrderRouter.patch('/:id/status', updateOrderStatus)
adminOrderRouter.patch('/:id/payment', updateOrderPayment)

export default publicOrderRouter
