import { Router } from 'express'
import {
  handleRegister,
  handleCustomerLogin,
  handleAdminLogin,
  handleVerifyAdminOtp,
  handleGetMe,
  handleLogout,
} from '../controllers/authController.js'
import { authenticateUser } from '../middleware/auth.js'
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.post('/register', authLimiter, handleRegister)
router.post('/login', authLimiter, handleCustomerLogin)
router.post('/admin/login', authLimiter, handleAdminLogin)
router.post('/verify-otp', otpLimiter, handleVerifyAdminOtp)
router.get('/me', authenticateUser, handleGetMe)
router.post('/logout', handleLogout)

export default router
