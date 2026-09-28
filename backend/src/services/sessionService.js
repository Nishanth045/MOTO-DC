import crypto from 'crypto'
import { query, memDb } from '../config/database.js'

export function generateSessionId() {
  return crypto.randomBytes(32).toString('hex')
}

export async function createOrUpdateSession({ sessionId, userId, ipAddress, userAgent, currentPage, city, state, country }) {
  const finalSessionId = sessionId || generateSessionId()
  const page = currentPage || '/'
  const ip = ipAddress || '127.0.0.1'
  const ua = (userAgent || 'Browser').substring(0, 500)
  const locCity = city || 'Chennai'
  const locState = state || 'Tamil Nadu'
  const locCountry = country || 'India'

  try {
    await query(
      `INSERT INTO user_sessions (session_id, user_id, login_timestamp, last_activity, ip_address, user_agent, current_page, city, state, country, is_active)
       VALUES (?, ?, NOW(), NOW(), ?, ?, ?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE
         last_activity = NOW(),
         current_page = VALUES(current_page),
         user_id = COALESCE(VALUES(user_id), user_id),
         is_active = TRUE`,
      [finalSessionId, userId || null, ip, ua, page, locCity, locState, locCountry]
    )

    // Sync in memory
    const existing = memDb.sessions.find(s => s.session_id === finalSessionId)
    if (existing) {
      existing.last_activity = new Date()
      existing.current_page = page
      existing.is_active = true
      if (userId) existing.user_id = userId
    } else {
      memDb.sessions.push({
        session_id: finalSessionId,
        user_id: userId || null,
        login_timestamp: new Date(),
        last_activity: new Date(),
        ip_address: ip,
        user_agent: ua,
        current_page: page,
        city: locCity,
        state: locState,
        country: locCountry,
        is_active: true,
      })
    }
  } catch (err) {
    console.error('[Session Create/Update Error]', err.message)
  }

  return finalSessionId
}

export async function touchSessionHeartbeat(sessionId, currentPage) {
  if (!sessionId) return false

  try {
    await query(
      `UPDATE user_sessions
       SET last_activity = NOW(), current_page = COALESCE(?, current_page), is_active = TRUE
       WHERE session_id = ?`,
      [currentPage || null, sessionId]
    )

    const sess = memDb.sessions.find(s => s.session_id === sessionId)
    if (sess) {
      sess.last_activity = new Date()
      if (currentPage) sess.current_page = currentPage
      sess.is_active = true
    }
    return true
  } catch (err) {
    console.error('[Session Heartbeat Error]', err.message)
    return false
  }
}

export async function endSession(sessionId) {
  if (!sessionId) return false

  try {
    await query(
      `UPDATE user_sessions
       SET is_active = FALSE, logout_timestamp = NOW()
       WHERE session_id = ?`,
      [sessionId]
    )

    const sess = memDb.sessions.find(s => s.session_id === sessionId)
    if (sess) {
      sess.is_active = false
      sess.logout_timestamp = new Date()
    }
    return true
  } catch (err) {
    console.error('[End Session Error]', err.message)
    return false
  }
}

export async function purgeInactiveSessions(timeoutSeconds = 60) {
  try {
    await query(
      `UPDATE user_sessions
       SET is_active = FALSE
       WHERE is_active = TRUE
         AND last_activity < DATE_SUB(NOW(), INTERVAL ? SECOND)`,
      [timeoutSeconds]
    )

    const cutoff = Date.now() - timeoutSeconds * 1000
    memDb.sessions.forEach(s => {
      if (s.is_active && new Date(s.last_activity).getTime() < cutoff) {
        s.is_active = false
      }
    })
  } catch (err) {
    console.error('[Purge Inactive Sessions Error]', err.message)
  }
}
