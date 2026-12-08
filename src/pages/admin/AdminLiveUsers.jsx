import { useState, useEffect, useCallback } from 'react'
import { Activity, Clock, ShieldCheck, RefreshCw, Users } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { usersApi, settingsApi, unwrapApiData } from '../../services/api'

export default function AdminLiveUsers() {
  const [users, setUsers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [lastSync, setLastSync] = useState(new Date().toLocaleTimeString())

  const loadActivity = useCallback(async () => {
    setLoading(true)
    try {
      const [userRaw, auditRaw] = await Promise.all([
        usersApi.getAll({ limit: 50 }),
        settingsApi.getAuditLogs().catch(() => ({ items: [] })),
      ])
      const userRes = unwrapApiData(userRaw)
      const auditRes = unwrapApiData(auditRaw)
      setUsers(Array.isArray(userRes?.items) ? userRes.items : Array.isArray(userRes) ? userRes : [])
      setAuditLogs(Array.isArray(auditRes?.items) ? auditRes.items : Array.isArray(auditRes) ? auditRes : [])
      setLastSync(new Date().toLocaleTimeString())
    } catch (err) {
      console.error('Failed to load activity monitor', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadActivity()
    const timer = setInterval(loadActivity, 30000)
    return () => clearInterval(timer)
  }, [loadActivity])

  const recentlySignedIn = users
    .filter((u) => u.lastLoginAt)
    .sort((a, b) => new Date(b.lastLoginAt) - new Date(a.lastLoginAt))

  return (
    <AdminLayout title="Customer Activity & Security Monitor">
      <div
        className="admin-card"
        style={{
          background: '#ECFDF5',
          border: '1px solid #A7F3D0',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Activity size={20} color="var(--admin-green)" />
          <div>
            <div style={{ fontWeight: 800, color: 'var(--admin-navy)', fontSize: '0.95rem' }}>
              Database-Backed Session &amp; Audit Monitor
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>
              Auto-refreshes every 30s from Supabase PostgreSQL · Last sync: {lastSync}
            </div>
          </div>
        </div>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={loadActivity}>
          <RefreshCw size={14} /> Refresh Now
        </button>
      </div>

      {/* Recent Sign-Ins Table */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">
            <Users size={18} color="var(--admin-red)" />
            Recent User Sign-Ins ({recentlySignedIn.length})
          </div>
        </div>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Authenticated</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.75rem', color: 'var(--admin-text-dim)' }}>
                    Loading account activity…
                  </td>
                </tr>
              ) : recentlySignedIn.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.75rem', color: 'var(--admin-text-dim)' }}>
                    No authenticated sign-ins recorded yet.
                  </td>
                </tr>
              ) : (
                recentlySignedIn.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--admin-navy)' }}>{u.name || 'Rider'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>{u.email}</div>
                    </td>
                    <td><span className="badge-status active">{u.role}</span></td>
                    <td>
                      <span className={`badge-status ${u.status === 'SUSPENDED' ? 'cancelled' : 'active'}`}>
                        {u.status || 'ACTIVE'}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem' }}>
                        <Clock size={13} color="var(--admin-navy)" />
                        {new Date(u.lastLoginAt).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{u._count?.orders ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Audit Logs */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <ShieldCheck size={18} color="var(--admin-blue)" />
            Recent Administrative Actions ({auditLogs.length})
          </div>
        </div>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--admin-text-dim)' }}>
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td style={{ fontWeight: 600 }}>{log.actorEmail || 'System'}</td>
                    <td><span className="badge-status active">{log.action}</span></td>
                    <td style={{ fontSize: '0.78rem' }}>{log.entityType} {log.entityId || ''}</td>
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
