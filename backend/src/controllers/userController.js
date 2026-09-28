import { query, memDb } from '../config/database.js'

export async function getUsers(req, res, next) {
  try {
    const { search, role, status, page = 1, limit = 20 } = req.query
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10)

    let whereClause = 'WHERE 1=1'
    const params = []

    if (search) {
      whereClause += ' AND (username LIKE ? OR email LIKE ?)'
      const term = `%${search}%`
      params.push(term, term)
    }

    if (role && role !== 'ALL') {
      whereClause += ' AND role = ?'
      params.push(role)
    }

    if (status && status !== 'ALL') {
      whereClause += ' AND account_status = ?'
      params.push(status)
    }

    const countRes = await query(`SELECT COUNT(*) AS total FROM users ${whereClause}`, params)
    const total = Number(countRes[0]?.total || 0)

    const users = await query(
      `SELECT
         user_id, username, email, role, account_status,
         registration_date, last_login_at, created_at, updated_at
       FROM users
       ${whereClause}
       ORDER BY registration_date DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit, 10), offset]
    )

    res.json({
      success: true,
      data: {
        items: users,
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

export async function getUserById(req, res, next) {
  try {
    const { id } = req.params
    const rows = await query(
      `SELECT user_id, username, email, role, account_status, registration_date, last_login_at
       FROM users WHERE user_id = ?`,
      [id]
    )

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } })
    }

    res.json({ success: true, data: rows[0] })
  } catch (err) {
    next(err)
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params
    const { status } = req.body

    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Status must be ACTIVE, INACTIVE, or SUSPENDED' } })
    }

    await query(`UPDATE users SET account_status = ? WHERE user_id = ?`, [status, id])
    const memUser = memDb.users.find(u => u.user_id == id)
    if (memUser) memUser.account_status = status

    res.json({ success: true, message: `User status updated to ${status}` })
  } catch (err) {
    next(err)
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params
    const { role } = req.body

    if (!['CUSTOMER', 'MANAGER', 'ADMIN'].includes(role)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_ROLE', message: 'Role must be CUSTOMER, MANAGER, or ADMIN' } })
    }

    // Only existing ADMIN can promote to ADMIN
    if (role === 'ADMIN' && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only an existing Admin can grant Admin privileges' } })
    }

    await query(`UPDATE users SET role = ? WHERE user_id = ?`, [role, id])
    const memUser = memDb.users.find(u => u.user_id == id)
    if (memUser) memUser.role = role

    res.json({ success: true, message: `User role updated to ${role}` })
  } catch (err) {
    next(err)
  }
}

export async function getUserSessions(req, res, next) {
  try {
    const { id } = req.params
    const sessions = await query(
      `SELECT session_id, login_timestamp, logout_timestamp, last_activity, ip_address, user_agent, current_page, city, state, country, is_active
       FROM user_sessions WHERE user_id = ?
       ORDER BY login_timestamp DESC
       LIMIT 50`,
      [id]
    )

    res.json({ success: true, data: sessions })
  } catch (err) {
    next(err)
  }
}

export async function getUserLoginHistory(req, res, next) {
  try {
    const { id } = req.params
    const logs = await query(
      `SELECT login_id, login_time, logout_time, ip_address, user_agent, login_status, failure_reason
       FROM login_logs WHERE user_id = ?
       ORDER BY login_time DESC
       LIMIT 50`,
      [id]
    )

    res.json({ success: true, data: logs })
  } catch (err) {
    next(err)
  }
}
