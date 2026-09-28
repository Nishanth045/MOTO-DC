import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5000')

let socket = null
let heartbeatTimer = null

export function getSessionId() {
  let sid = localStorage.getItem('moto-dc-session-id')
  if (!sid) {
    sid = 'sess_' + Math.random().toString(36).substring(2) + Date.now().toString(36)
    localStorage.setItem('moto-dc-session-id', sid)
  }
  return sid
}

export function initSocketPresence() {
  if (socket && socket.connected) return socket

  socket = io(`${SOCKET_URL}/live`, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 3000,
  })

  socket.on('connect', () => {
    const sessionId = getSessionId()
    const storedAccount = JSON.parse(localStorage.getItem('moto-dc-account') || 'null')

    socket.emit('init_session', {
      sessionId,
      userId: storedAccount?.userId || storedAccount?.id || null,
      currentPage: window.location.pathname,
      city: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India',
    })

    // Start 25-second heartbeat loop
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    heartbeatTimer = setInterval(() => {
      if (socket.connected) {
        socket.emit('heartbeat', {
          sessionId: getSessionId(),
          currentPage: window.location.pathname,
        })
      }
    }, 25000)
  })

  socket.on('session_registered', (data) => {
    if (data?.sessionId) {
      localStorage.setItem('moto-dc-session-id', data.sessionId)
    }
  })

  return socket
}

export function reportPageView(pathname) {
  if (socket && socket.connected) {
    socket.emit('page_view', {
      sessionId: getSessionId(),
      page: pathname,
    })
  }
}

export function subscribeLiveUsers(callback) {
  try {
    const s = initSocketPresence()
    if (!s) return () => {}
    s.emit('request_live_users')

    const handler = (data) => {
      if (typeof callback === 'function') {
        callback(data)
      }
    }

    s.on('live_users_data', handler)
    return () => {
      try {
        s.off('live_users_data', handler)
      } catch {}
    }
  } catch (err) {
    console.warn('[Socket Presence] Subscription skipped:', err?.message || err)
    return () => {}
  }
}

