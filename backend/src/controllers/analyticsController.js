import { getOverviewMetrics, getLoginAnalytics, getRevenueAnalytics } from '../services/analyticsService.js'
import { getLiveUsers } from '../services/liveUserService.js'

export async function getOverview(req, res, next) {
  try {
    const metrics = await getOverviewMetrics()
    res.json({ success: true, data: metrics })
  } catch (err) {
    next(err)
  }
}

export async function getLogins(req, res, next) {
  try {
    const { fromDate, toDate } = req.query
    const analytics = await getLoginAnalytics({ fromDate, toDate })
    res.json({ success: true, data: analytics })
  } catch (err) {
    next(err)
  }
}

export async function getPeakHours(req, res, next) {
  try {
    const analytics = await getLoginAnalytics()
    res.json({ success: true, data: analytics.peakHours })
  } catch (err) {
    next(err)
  }
}

export async function getLiveUsersAnalytics(req, res, next) {
  try {
    const users = await getLiveUsers()
    res.json({ success: true, data: { count: users.length, users } })
  } catch (err) {
    next(err)
  }
}

export async function getRevenue(req, res, next) {
  try {
    const revenue = await getRevenueAnalytics()
    res.json({ success: true, data: revenue })
  } catch (err) {
    next(err)
  }
}
