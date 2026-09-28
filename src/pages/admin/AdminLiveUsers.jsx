import { useState, useEffect } from 'react'
import {
  Radio,
  Users,
  MapPin,
  Clock,
  Globe,
  Monitor,
  Activity,
  RefreshCw,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { subscribeLiveUsers } from '../../services/socket.js'
import { analyticsApi } from '../../services/api.js'

export default function AdminLiveUsers() {
  const [liveUsers, setLiveUsers] = useState([])
  const [liveCount, setLiveCount] = useState(0)
  const [lastPing, setLastPing] = useState(new Date().toLocaleTimeString())
  const [loading, setLoading] = useState(true)

  async function fetchLiveUsersHttp() {
    try {
      const res = await analyticsApi.getLiveUsers()
      if (res?.data?.users) {
        setLiveUsers(res.data.users)
        setLiveCount(res.data.count)
        setLastPing(new Date().toLocaleTimeString())
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLiveUsersHttp()

    // Real-time socket stream
    const unsubscribe = subscribeLiveUsers((data) => {
      if (data?.users) {
        setLiveUsers(data.users)
        setLiveCount(data.count)
        setLastPing(new Date().toLocaleTimeString())
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  return (
    <AdminLayout title="Real-Time Live Users Telemetry">
      {/* ── Status Banner ── */}
      <div className="admin-card" style={{ padding: '1.25rem', background: 'linear-gradient(90deg, rgba(0, 230, 118, 0.08) 0%, rgba(18, 24, 38, 0.7) 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--admin-green-glow)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(0, 230, 118, 0.4)',
            }}>
              <Radio size={24} color="var(--admin-green)" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="pulse-dot" />
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#fff' }}>
                  {liveCount} Active {liveCount === 1 ? 'Rider' : 'Riders'} Online
                </h2>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', margin: '4px 0 0 0' }}>
                Streaming live socket heartbeats (updated every ~20s). Last heartbeat broadcast: {lastPing}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={fetchLiveUsersHttp}
            style={{ fontSize: '0.78rem' }}
          >
            <RefreshCw size={14} /> Force Sync
          </button>
        </div>
      </div>

      {/* ── Live Users Table ── */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <Activity size={18} color="var(--admin-green)" />
            Active Session Stream ({liveUsers.length})
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
            Timeout threshold: 60s inactivity
          </span>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User / Rider</th>
                <th>Current Page</th>
                <th>Approximate Location</th>
                <th>Session Duration</th>
                <th>IP Address</th>
                <th>Last Ping</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Connecting to telemetry socket…
                  </td>
                </tr>
              ) : liveUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No riders currently detected online.
                  </td>
                </tr>
              ) : (
                liveUsers.map((u, idx) => (
                  <tr key={u.session_id || idx}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#fff' }}>{u.username}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{u.email}</div>
                    </td>
                    <td>
                      <code style={{
                        color: 'var(--admin-gold)',
                        background: 'rgba(255,255,255,0.04)',
                        padding: '3px 8px',
                        borderRadius: 4,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}>
                        {u.current_page || '/'}
                      </code>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--admin-text-main)' }}>
                        <MapPin size={13} color="var(--admin-blue)" />
                        {u.city || 'Chennai'}, {u.state || 'Tamil Nadu'}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#fff' }}>
                        <Clock size={13} color="var(--admin-gold)" />
                        {u.durationFormatted || '00:45'}
                      </span>
                    </td>
                    <td>
                      <code style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
                        {u.ip_address || '127.0.0.1'}
                      </code>
                    </td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>
                      {new Date(u.last_activity).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className="badge-status active">
                        <span className="pulse-dot" /> LIVE
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}
