import { Router } from 'express'
import {
  handleAdminLogin,
  handleVerifyAdminOtp,
  handleGetMe,
  handleLogout,
} from '../controllers/authController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireAdmin, requireManager } from '../middleware/admin.js'
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.post('/login', authLimiter, handleAdminLogin)
router.post('/verify-otp', otpLimiter, handleVerifyAdminOtp)
router.post('/resend-otp', otpLimiter, handleAdminLogin)
router.post('/logout', handleLogout)
router.get('/me', authenticateUser, requireManager, handleGetMe)

export default router
