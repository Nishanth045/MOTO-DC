import { Router } from 'express'
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  updateProductStatus,
  updateProductStock,
  uploadImages,
  deleteProductImage,
} from '../controllers/productController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireAdmin, requireManager } from '../middleware/admin.js'
import { uploadProductImages } from '../utils/upload.js'

// Public router (mounted at /api/products)
export const publicProductRouter = Router()
publicProductRouter.get('/', getProducts)
publicProductRouter.get('/:id', getProductById)

// Admin router (mounted at /api/admin/products)
export const adminProductRouter = Router()
adminProductRouter.use(authenticateUser, requireManager)

adminProductRouter.get('/', getProducts)
adminProductRouter.get('/:id', getProductById)
adminProductRouter.post('/', requireAdmin, createProduct)
adminProductRouter.put('/:id', requireAdmin, updateProduct)
adminProductRouter.delete('/:id', requireAdmin, deleteProduct)
adminProductRouter.patch('/:id/status', updateProductStatus)
adminProductRouter.patch('/:id/stock', updateProductStock)
adminProductRouter.post('/:id/images', requireAdmin, uploadProductImages.array('images', 6), uploadImages)
adminProductRouter.delete('/:id/images/:imageId', requireAdmin, deleteProductImage)

export default publicProductRouter
