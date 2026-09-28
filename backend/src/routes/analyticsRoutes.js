import { Router } from 'express'
import {
  getOverview,
  getLogins,
  getPeakHours,
  getLiveUsersAnalytics,
  getRevenue,
} from '../controllers/analyticsController.js'
import { authenticateUser } from '../middleware/auth.js'
import { requireManager } from '../middleware/admin.js'

const router = Router()
router.use(authenticateUser, requireManager)

router.get('/overview', getOverview)
router.get('/logins', getLogins)
router.get('/peak-hours', getPeakHours)
router.get('/live-users', getLiveUsersAnalytics)
router.get('/revenue', getRevenue)

export default router
