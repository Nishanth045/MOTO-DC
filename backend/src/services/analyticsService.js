import { query } from '../config/database.js'

export async function getOverviewMetrics() {
  const [
    totalUsersRes,
    activeUsersRes,
    totalProductsRes,
    lowStockRes,
    todayOrdersRes,
    todayRevenueRes,
    monthlyRevenueRes,
    pendingOrdersRes,
  ] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM users`),
    query(`SELECT COUNT(DISTINCT user_id) AS total FROM user_sessions WHERE is_active = TRUE AND last_activity >= DATE_SUB(NOW(), INTERVAL 60 SECOND)`),
    query(`SELECT COUNT(*) AS total FROM products WHERE status != 'INACTIVE'`),
    query(`SELECT COUNT(*) AS total FROM products WHERE stock_quantity <= 5 AND status != 'INACTIVE'`),
    query(`SELECT COUNT(*) AS total FROM orders WHERE created_at >= CURDATE()`),
    query(`SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE payment_status = 'PAID' AND created_at >= CURDATE()`),
    query(`SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE payment_status = 'PAID' AND created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`),
    query(`SELECT COUNT(*) AS total FROM orders WHERE order_status = 'PENDING'`),
  ])

  return {
    totalUsers: Number(totalUsersRes[0]?.total || 0),
    activeUsers: Math.max(1, Number(activeUsersRes[0]?.total || 0)),
    totalProducts: Number(totalProductsRes[0]?.total || 0),
    lowStockProducts: Number(lowStockRes[0]?.total || 0),
    todayOrders: Number(todayOrdersRes[0]?.total || 0),
    todayRevenue: Number(todayRevenueRes[0]?.total || 0),
    monthlyRevenue: Number(monthlyRevenueRes[0]?.total || 0),
    pendingOrders: Number(pendingOrdersRes[0]?.total || 0),
  }
}

export async function getLoginAnalytics({ fromDate, toDate } = {}) {
  let dateFilter = 'login_time >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)'
  const params = []

  if (fromDate && toDate) {
    dateFilter = 'login_time >= ? AND login_time <= ?'
    params.push(fromDate, `${toDate} 23:59:59`)
  }

  // Daily Trend
  const dailyTrend = await query(
    `SELECT
       DATE(login_time) AS login_date,
       COUNT(*) AS total_logins,
       SUM(CASE WHEN login_status = 'SUCCESS' THEN 1 ELSE 0 END) AS successful_logins,
       SUM(CASE WHEN login_status = 'FAILED' THEN 1 ELSE 0 END) AS failed_logins
     FROM login_logs
     WHERE ${dateFilter}
     GROUP BY DATE(login_time)
     ORDER BY login_date ASC`,
    params
  )

  // Peak usage hours
  const peakHours = await query(
    `SELECT
       HOUR(login_time) AS login_hour,
       COUNT(*) AS total_logins
     FROM login_logs
     WHERE login_status = 'SUCCESS'
     GROUP BY HOUR(login_time)
     ORDER BY login_hour ASC`
  )

  // Status breakdown
  const statusStats = await query(
    `SELECT
       login_status,
       COUNT(*) AS total
     FROM login_logs
     GROUP BY login_status`
  )

  // Today and Month counts
  const [todayLoginsRes, monthLoginsRes] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM login_logs WHERE login_status = 'SUCCESS' AND login_time >= CURDATE()`),
    query(`SELECT COUNT(*) AS total FROM login_logs WHERE login_status = 'SUCCESS' AND login_time >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`),
  ])

  // Format peak hours into standard 24h labels
  const formattedPeakHours = Array.from({ length: 24 }, (_, h) => {
    const found = peakHours.find(p => Number(p.login_hour) === h)
    const hourLabel = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`
    return {
      hour: h,
      label: hourLabel,
      total_logins: Number(found?.total_logins || 0),
    }
  })

  // Format daily trend
  const formattedDailyTrend = (dailyTrend || []).map(d => {
    let dateStr = new Date().toISOString().substring(0, 10)
    try {
      if (typeof d.login_date === 'string' && d.login_date.length >= 10) {
        dateStr = d.login_date.substring(0, 10)
      } else if (d.login_date) {
        const parsed = new Date(d.login_date)
        if (!isNaN(parsed.getTime())) {
          dateStr = parsed.toISOString().substring(0, 10)
        }
      }
    } catch {
      dateStr = new Date().toISOString().substring(0, 10)
    }

    return {
      date: dateStr,
      logins: Number(d.total_logins || 0),
      success: Number(d.successful_logins || 0),
      failed: Number(d.failed_logins || 0),
    }
  })

  return {
    todayLogins: Number(todayLoginsRes[0]?.total || 0),
    monthLogins: Number(monthLoginsRes[0]?.total || 0),
    dailyTrend: formattedDailyTrend,
    peakHours: formattedPeakHours,
    statusBreakdown: statusStats.map(s => ({
      name: s.login_status === 'SUCCESS' ? 'Successful' : 'Failed',
      value: Number(s.total || 0),
    })),
  }
}

export async function getRevenueAnalytics() {
  const rows = await query(`
    SELECT
      DATE(created_at) AS order_date,
      COUNT(*) AS total_orders,
      COALESCE(SUM(total_amount), 0) AS total_revenue
    FROM orders
    WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
    GROUP BY DATE(created_at)
    ORDER BY order_date ASC
  `)

  return rows.map((r) => {
    let dateStr = new Date().toISOString().substring(0, 10)
    try {
      const rawDate = r.order_date || r.created_at
      if (typeof rawDate === 'string' && rawDate.length >= 10) {
        dateStr = rawDate.substring(0, 10)
      } else if (rawDate) {
        const parsed = new Date(rawDate)
        if (!isNaN(parsed.getTime())) {
          dateStr = parsed.toISOString().substring(0, 10)
        }
      }
    } catch {
      dateStr = new Date().toISOString().substring(0, 10)
    }

    return {
      date: dateStr,
      orders: Number(r.total_orders || 1),
      revenue: Number(r.total_revenue || r.total_amount || 0),
    }
  })
}
