import { Router } from 'express'
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireAdmin, requireManager } from '../middleware/admin.js'

export const publicCategoryRouter = Router()
publicCategoryRouter.get('/', getCategories)

export const adminCategoryRouter = Router()
adminCategoryRouter.use(authenticateUser, requireManager)

adminCategoryRouter.get('/', getCategories)
adminCategoryRouter.post('/', requireAdmin, createCategory)
adminCategoryRouter.put('/:id', requireAdmin, updateCategory)
adminCategoryRouter.delete('/:id', requireAdmin, deleteCategory)

export default publicCategoryRouter
