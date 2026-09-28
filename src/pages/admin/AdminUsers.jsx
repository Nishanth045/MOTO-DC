import { useState, useEffect } from 'react'
import {
  Users,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  UserX,
  History,
  Activity,
  X,
  CheckCircle,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { usersApi } from '../../services/api.js'

export default function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [toastMessage, setToastMessage] = useState('')

  // Modals
  const [activeModal, setActiveModal] = useState(null) // 'sessions' | 'history' | 'role'
  const [selectedUser, setSelectedUser] = useState(null)
  const [userSessions, setUserSessions] = useState([])
  const [userLogs, setUserLogs] = useState([])
  const [modalLoading, setModalLoading] = useState(false)
  const [selectedRole, setSelectedRole] = useState('CUSTOMER')

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 4000)
  }

  async function loadUsers() {
    try {
      setLoading(true)
      const res = await usersApi.getAll({
        search: search.trim() || undefined,
        role: roleFilter,
        status: statusFilter,
        limit: 50,
      })
      if (res?.data) {
        setUsers(res.data.items || [])
      }
    } catch (err) {
      console.error('Failed to load users', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [roleFilter, statusFilter])

  function handleSearchSubmit(e) {
    e.preventDefault()
    loadUsers()
  }

  async function handleStatusChange(user, newStatus) {
    try {
      await usersApi.updateStatus(user.user_id, newStatus)
      showToast(`User ${user.username} status set to ${newStatus}`)
      loadUsers()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleOpenRoleModal(user) {
    setSelectedUser(user)
    setSelectedRole(user.role)
    setActiveModal('role')
  }

  async function handleSaveRole() {
    try {
      await usersApi.updateRole(selectedUser.user_id, selectedRole)
      showToast(`Role updated to ${selectedRole}`)
      setActiveModal(null)
      loadUsers()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleOpenSessions(user) {
    setSelectedUser(user)
    setActiveModal('sessions')
    setModalLoading(true)
    try {
      const res = await usersApi.getSessions(user.user_id)
      setUserSessions(res?.data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setModalLoading(false)
    }
  }

  async function handleOpenHistory(user) {
    setSelectedUser(user)
    setActiveModal('history')
    setModalLoading(true)
    try {
      const res = await usersApi.getLoginHistory(user.user_id)
      setUserLogs(res?.data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setModalLoading(false)
    }
  }

  return (
    <AdminLayout title="User & Security Management">
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 1000,
          background: 'linear-gradient(135deg, #1e293b, #0f172a)',
          border: '1px solid var(--admin-gold)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '8px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontWeight: 600,
          fontSize: '0.85rem',
        }}>
          <CheckCircle size={16} color="var(--admin-gold)" />
          {toastMessage}
        </div>
      )}

      {/* Filter Bar */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: '1 1 300px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                className="admin-input"
                style={{ width: '100%', paddingLeft: '2.4rem' }}
                placeholder="Search by username or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--admin-text-dim)' }} />
            </div>
            <button type="submit" className="admin-btn admin-btn-secondary">
              Search
            </button>
          </form>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <select
              className="admin-select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">All Roles</option>
              <option value="CUSTOMER">Customer</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>

            <select
              className="admin-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Email Address</th>
                <th>Role</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Last Login</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading user records…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No users found matching filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.user_id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#fff' }}>{u.username}</div>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleOpenRoleModal(u)}
                        style={{
                          background: u.role === 'ADMIN' ? 'var(--admin-gold-glow)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${u.role === 'ADMIN' ? 'var(--admin-gold)' : 'var(--admin-border-subtle)'}`,
                          color: u.role === 'ADMIN' ? 'var(--admin-gold)' : '#fff',
                          borderRadius: 4,
                          padding: '3px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Click to change role"
                      >
                        {u.role}
                      </button>
                    </td>
                    <td>
                      <span className={`badge-status ${(u.account_status || 'ACTIVE').toLowerCase()}`}>
                        {u.account_status || 'ACTIVE'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                      {u.registration_date ? new Date(u.registration_date).toLocaleDateString('en-IN') : 'N/A'}
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                      {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'Never'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        {u.account_status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '5px 8px', color: 'var(--admin-red)' }}
                            title="Deactivate User"
                            onClick={() => handleStatusChange(u, 'INACTIVE')}
                          >
                            <UserX size={14} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '5px 8px', color: 'var(--admin-green)' }}
                            title="Activate User"
                            onClick={() => handleStatusChange(u, 'ACTIVE')}
                          >
                            <UserCheck size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 8px' }}
                          title="View Live & Past Sessions"
                          onClick={() => handleOpenSessions(u)}
                        >
                          <Activity size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          style={{ padding: '5px 8px' }}
                          title="View Login Audit History"
                          onClick={() => handleOpenHistory(u)}
                        >
                          <History size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Role Modal ── */}
      {activeModal === 'role' && selectedUser && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#0d111a', border: '1px solid var(--admin-border-subtle)', borderRadius: 12, padding: 24, width: '100%', maxWidth: 400 }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.1rem', fontWeight: 800 }}>
              Change Role: {selectedUser.username}
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 8 }}>
                Select Privilege Level:
              </label>
              <select
                className="admin-select"
                style={{ width: '100%' }}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                <option value="CUSTOMER">CUSTOMER (Standard Storefront Rider)</option>
                <option value="MANAGER">MANAGER (Catalog & Inventory Specialist)</option>
                <option value="ADMIN">ADMIN (Full Root System Authority)</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setActiveModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveRole}>Save Role</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Sessions Modal ── */}
      {activeModal === 'sessions' && selectedUser && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#0d111a', border: '1px solid var(--admin-border-subtle)', borderRadius: 12, padding: 24, width: '100%', maxWidth: 700, maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                Sessions for {selectedUser.username} ({selectedUser.email})
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            {modalLoading ? (
              <p>Loading sessions…</p>
            ) : userSessions.length === 0 ? (
              <p style={{ color: 'var(--admin-text-dim)' }}>No session history recorded.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Current Page</th>
                    <th>IP / Location</th>
                    <th>Last Activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {userSessions.map((s, idx) => (
                    <tr key={s.session_id || idx}>
                      <td><code>{s.current_page}</code></td>
                      <td>{s.ip_address} ({s.city || 'India'})</td>
                      <td>{new Date(s.last_activity).toLocaleTimeString()}</td>
                      <td>
                        <span className={`badge-status ${s.is_active ? 'active' : 'inactive'}`}>
                          {s.is_active ? 'ACTIVE' : 'EXPIRED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ── Login History Modal ── */}
      {activeModal === 'history' && selectedUser && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#0d111a', border: '1px solid var(--admin-border-subtle)', borderRadius: 12, padding: 24, width: '100%', maxWidth: 700, maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                Login Audit Trail for {selectedUser.username}
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            {modalLoading ? (
              <p>Loading login audit…</p>
            ) : userLogs.length === 0 ? (
              <p style={{ color: 'var(--admin-text-dim)' }}>No login logs found.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Status</th>
                    <th>IP Address</th>
                    <th>Device User Agent</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {userLogs.map((l, idx) => (
                    <tr key={l.login_id || idx}>
                      <td>{new Date(l.login_time).toLocaleString()}</td>
                      <td>
                        <span className={`badge-status ${l.login_status.toLowerCase()}`}>
                          {l.login_status}
                        </span>
                      </td>
                      <td>{l.ip_address}</td>
                      <td style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {l.user_agent}
                      </td>
                      <td style={{ color: 'var(--admin-red)', fontSize: '0.75rem' }}>{l.failure_reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
