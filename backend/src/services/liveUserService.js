import { query, memDb } from '../config/database.js'

export async function getLiveUsers() {
  const sql = `
    SELECT
      s.session_id,
      COALESCE(u.username, 'Guest Rider') AS username,
      COALESCE(u.email, 'guest@motodc.co') AS email,
      COALESCE(u.role, 'GUEST') AS role,
      s.current_page,
      s.login_timestamp,
      s.last_activity,
      s.ip_address,
      s.city,
      s.state,
      s.country
    FROM user_sessions s
    LEFT JOIN users u ON s.user_id = u.user_id
    WHERE s.is_active = TRUE
      AND s.last_activity >= DATE_SUB(NOW(), INTERVAL 60 SECOND)
    ORDER BY s.last_activity DESC
  `

  try {
    const rows = await query(sql)
    const now = Date.now()

    return rows.map(r => {
      const loginTime = new Date(r.login_timestamp).getTime()
      const durationSeconds = Math.max(0, Math.floor((now - loginTime) / 1000))
      const minutes = Math.floor(durationSeconds / 60)
      const seconds = durationSeconds % 60
      const durationFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

      return {
        ...r,
        durationFormatted,
        durationSeconds,
        isLive: true,
      }
    })
  } catch (err) {
    console.error('[Live Users Query Error]', err.message)
    return []
  }
}
