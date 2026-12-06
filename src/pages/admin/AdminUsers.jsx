import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Shield,
  Ban,
  CheckCircle,
  Eye,
  X,
  RefreshCw,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { usersApi, unwrapApiData } from '../../services/api'

export default function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [toastMessage, setToastMessage] = useState('')

  const [activeModal, setActiveModal] = useState(null) // 'role' | 'detail'
  const [selectedUser, setSelectedUser] = useState(null)
  const [userDetail, setUserDetail] = useState(null)
  const [selectedRole, setSelectedRole] = useState('CUSTOMER')
  const [modalLoading, setModalLoading] = useState(false)

  function showToast(msg) {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3200)
  }

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = unwrapApiData(await usersApi.getAll({
        limit: 100,
        search: search.trim() || undefined,
      }))
      const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []
      setUsers(list)
    } catch (err) {
      console.error('Failed to load users', err)
      setError(err.message || 'Unable to load customers')
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter
    const matchStatus = statusFilter === 'ALL' || (u.status || 'ACTIVE') === statusFilter
    return matchRole && matchStatus
  })

  async function handleStatusChange(user, newStatus) {
    try {
      await usersApi.updateStatus(user.id, newStatus)
      showToast(`User ${user.name || user.email} status set to ${newStatus}`)
      await loadUsers()
    } catch (err) {
      alert(err.message || 'Failed to update status')
    }
  }

  async function handleSaveRole() {
    if (!selectedUser) return
    try {
      await usersApi.updateRole(selectedUser.id, selectedRole)
      showToast(`User ${selectedUser.name || selectedUser.email} role promoted to ${selectedRole}`)
      setActiveModal(null)
      await loadUsers()
    } catch (err) {
      alert(err.message || 'Failed to update role')
    }
  }

  async function handleOpenDetail(user) {
    setSelectedUser(user)
    setUserDetail(null)
    setActiveModal('detail')
    setModalLoading(true)
    try {
      const full = unwrapApiData(await usersApi.getById(user.id))
      setUserDetail(full)
    } catch (err) {
      console.error('Failed to fetch user detail', err)
    } finally {
      setModalLoading(false)
    }
  }

  return (
    <AdminLayout title="Customer & Access Management">
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 1000,
          background: '#0f172a',
          border: '1px solid var(--admin-gold)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: 8,
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontWeight: 600,
          fontSize: '0.85rem',
        }}>
          <CheckCircle size={16} color="var(--admin-gold)" />
          {toastMessage}
        </div>
      )}

      {error && (
        <div style={{ background: 'var(--admin-red-glow)', border: '1px solid var(--admin-red)', color: '#fff', padding: '0.85rem 1rem', borderRadius: 8, marginBottom: '1rem', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="admin-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ position: 'relative', flex: '1 1 280px' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--admin-text-dim)' }} />
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%', paddingLeft: '2.4rem' }}
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select className="admin-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="ALL">All Roles</option>
              <option value="CUSTOMER">Customer</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>

            <select className="admin-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            <button type="button" className="admin-btn admin-btn-secondary" onClick={loadUsers}>
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Customer / Account</th>
                <th>Role</th>
                <th>Status</th>
                <th>Orders</th>
                <th>Addresses</th>
                <th>Last Login</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    Loading users…
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--admin-text-dim)' }}>
                    No users found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const status = u.status || 'ACTIVE'
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#fff' }}>{u.name || 'Rider'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)' }}>{u.email}</div>
                        {u.phone && <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)' }}>{u.phone}</div>}
                      </td>
                      <td>
                        <span className={`badge-status ${u.role === 'CUSTOMER' ? 'inactive' : 'active'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span className={`badge-status ${status === 'ACTIVE' ? 'active' : 'cancelled'}`}>
                          {status}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>{u._count?.orders ?? 0}</td>
                      <td>{u._count?.addresses ?? 0}</td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--admin-text-dim)' }}>
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'Never'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '5px 8px' }}
                            title="View Orders & Addresses"
                            onClick={() => handleOpenDetail(u)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ padding: '5px 8px' }}
                            title="Change Role"
                            onClick={() => {
                              setSelectedUser(u)
                              setSelectedRole(u.role)
                              setActiveModal('role')
                            }}
                          >
                            <Shield size={14} />
                          </button>
                          {status === 'ACTIVE' ? (
                            <button
                              type="button"
                              className="admin-btn admin-btn-danger"
                              style={{ padding: '5px 8px' }}
                              title="Suspend Account"
                              onClick={() => handleStatusChange(u, 'SUSPENDED')}
                            >
                              <Ban size={14} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-btn admin-btn-secondary"
                              style={{ padding: '5px 8px', color: '#00e676' }}
                              title="Activate Account"
                              onClick={() => handleStatusChange(u, 'ACTIVE')}
                            >
                              <CheckCircle size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Modal */}
      {activeModal === 'role' && selectedUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#0d111a', border: '1px solid var(--admin-border-subtle)', borderRadius: 12, padding: 24, width: '100%', maxWidth: 420 }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.1rem', fontWeight: 800 }}>
              Change Role: {selectedUser.name || selectedUser.email}
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--admin-text-muted)', marginBottom: 8 }}>
                Privilege Level:
              </label>
              <select
                className="admin-select"
                style={{ width: '100%' }}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                <option value="CUSTOMER">CUSTOMER (Standard Storefront)</option>
                <option value="MANAGER">MANAGER (Catalog & Inventory)</option>
                <option value="ADMIN">ADMIN (Full Operations)</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN (System Authority)</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setActiveModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveRole}>Save Role</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {activeModal === 'detail' && selectedUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#0d111a', border: '1px solid var(--admin-border-subtle)', borderRadius: 12, padding: 24, width: '100%', maxWidth: 700, maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                {selectedUser.name || 'Customer'} ({selectedUser.email})
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {modalLoading ? (
              <p>Loading profile details…</p>
            ) : !userDetail ? (
              <p style={{ color: 'var(--admin-text-dim)' }}>Could not load extended details.</p>
            ) : (
              <>
                <h4 style={{ fontSize: '0.82rem', textTransform: 'uppercase', color: 'var(--admin-gold)', marginBottom: 8 }}>
                  Saved Addresses ({userDetail.addresses?.length || 0})
                </h4>
                {userDetail.addresses?.length ? (
                  <div style={{ display: 'grid', gap: 8, marginBottom: 18 }}>
                    {userDetail.addresses.map((a) => (
                      <div key={a.id} style={{ background: 'rgba(255,255,255,0.03)', padding: 10, borderRadius: 6, fontSize: '0.8rem' }}>
                        <strong>{a.label || 'Address'}</strong> — {a.line1}, {a.city}, {a.state} {a.postalCode}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: 'var(--admin-text-dim)', fontSize: '0.8rem', marginBottom: 16 }}>No saved addresses.</p>
                )}

                <h4 style={{ fontSize: '0.82rem', textTransform: 'uppercase', color: 'var(--admin-gold)', marginBottom: 8 }}>
                  Recent Orders ({userDetail.orders?.length || 0})
                </h4>
                {userDetail.orders?.length ? (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userDetail.orders.map((o) => (
                        <tr key={o.id}>
                          <td style={{ fontWeight: 700 }}>{o.number}</td>
                          <td>{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                          <td><span className={`badge-status ${String(o.status).toLowerCase()}`}>{o.status}</span></td>
                          <td style={{ textAlign: 'right', color: 'var(--admin-gold)', fontWeight: 700 }}>₹{Number(o.total || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ color: 'var(--admin-text-dim)', fontSize: '0.8rem' }}>No orders placed yet.</p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
