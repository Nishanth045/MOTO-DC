import { createOrUpdateSession, touchSessionHeartbeat, endSession, purgeInactiveSessions } from '../services/sessionService.js'
import { getLiveUsers } from '../services/liveUserService.js'

export function setupLiveUsersSocket(io) {
  const liveNamespace = io.of('/live')

  async function broadcastLiveUsers() {
    try {
      const liveList = await getLiveUsers()
      liveNamespace.emit('live_users_data', {
        count: liveList.length,
        users: liveList,
        timestamp: new Date().toISOString(),
      })
    } catch (err) {
      console.error('[Socket Broadcast Error]', err.message)
    }
  }

  // Periodic purge of inactive sessions (>60s) every 15s
  setInterval(async () => {
    await purgeInactiveSessions(60)
    await broadcastLiveUsers()
  }, 15000)

  liveNamespace.on('connection', async (socket) => {
    let clientSessionId = null

    socket.on('init_session', async (payload) => {
      try {
        const { sessionId, userId, currentPage, city, state, country } = payload || {}
        const ip = socket.handshake.address || '127.0.0.1'
        const userAgent = socket.handshake.headers['user-agent'] || 'Browser'

        clientSessionId = await createOrUpdateSession({
          sessionId,
          userId,
          ipAddress: ip,
          userAgent,
          currentPage: currentPage || '/',
          city,
          state,
          country,
        })

        socket.emit('session_registered', { sessionId: clientSessionId })
        await broadcastLiveUsers()
      } catch (err) {
        console.error('[Socket Init Session Error]', err.message)
      }
    })

    socket.on('heartbeat', async (payload) => {
      try {
        const { sessionId, currentPage } = payload || {}
        const sid = sessionId || clientSessionId
        if (sid) {
          await touchSessionHeartbeat(sid, currentPage)
          await broadcastLiveUsers()
        }
      } catch (err) {
        console.error('[Socket Heartbeat Error]', err.message)
      }
    })

    socket.on('page_view', async (payload) => {
      try {
        const { sessionId, page } = payload || {}
        const sid = sessionId || clientSessionId
        if (sid) {
          await touchSessionHeartbeat(sid, page)
          await broadcastLiveUsers()
        }
      } catch (err) {
        console.error('[Socket Page View Error]', err.message)
      }
    })

    socket.on('request_live_users', async () => {
      await broadcastLiveUsers()
    })

    socket.on('disconnect', async () => {
      // Mark session disconnected or let heartbeat inactivity handle it
      if (clientSessionId) {
        setTimeout(async () => {
          await broadcastLiveUsers()
        }, 2000)
      }
    })
  })
}
