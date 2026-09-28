import { Router } from 'express'
import {
  getUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  getUserSessions,
  getUserLoginHistory,
} from '../controllers/userController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireAdmin, requireManager } from '../middleware/admin.js'

const router = Router()
router.use(authenticateUser, requireManager)

router.get('/', getUsers)
router.get('/:id', getUserById)
router.patch('/:id/status', requireAdmin, updateUserStatus)
router.patch('/:id/role', requireAdmin, updateUserRole)
router.get('/:id/sessions', getUserSessions)
router.get('/:id/login-history', getUserLoginHistory)

export default router
