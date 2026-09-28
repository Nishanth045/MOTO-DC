import { useState, useEffect } from 'react'
import {
  Settings,
  Shield,
  Database,
  Cpu,
  CheckCircle,
  Key,
  Server,
  Zap,
} from 'lucide-react'
import AdminLayout from './AdminLayout.jsx'
import { apiClient } from '../../services/api.js'

export default function AdminSettings() {
  const [healthData, setHealthData] = useState(null)
  const [loading, setLoading] = useState(true)

  let adminAccount = {}
  try {
    adminAccount = JSON.parse(localStorage.getItem('moto-dc-account') || '{}') || {}
  } catch {
    adminAccount = {}
  }

  useEffect(() => {
    if (apiClient && apiClient.get) {
      apiClient.get('/../health')
        .then((data) => setHealthData(data))
        .catch(() => setHealthData(null))
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  return (
    <AdminLayout title="System Architecture & Settings">
      {/* ── Admin Identity Profile Card ── */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <Shield size={18} color="var(--admin-gold)" />
            Authenticated Administrator Profile
          </div>
          <span className="badge-status active">SESSION VERIFIED</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginTop: '0.5rem' }}>
          <div>
            <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>USERNAME:</span>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{adminAccount.username || 'superadmin'}</div>
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>EMAIL:</span>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{adminAccount.email || 'admin@motodc.com'}</div>
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>SECURITY ROLE:</span>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--admin-gold)' }}>{adminAccount.role || 'ADMIN'}</div>
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>2FA OTP AUTH:</span>
            <div style={{ fontSize: '0.9rem', color: 'var(--admin-green)', fontWeight: 600 }}>Active (5-Minute Window)</div>
          </div>
        </div>
      </div>

      {/* ── Database & Infrastructure Topology ── */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">
            <Database size={18} color="var(--admin-blue)" />
            Database & System Telemetry
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>Database Target</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginTop: 4 }}>
              PostgreSQL 16 (Prisma ORM)
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: 2 }}>
              Catalog: <code>motodc</code>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>Connection Mode</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--admin-green)', marginTop: 4 }}>
              {healthData?.database?.driver ? `Prisma (${healthData.database.status})` : 'Prisma / Dual-Engine Resilient'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: 2 }}>
              PostgreSQL Primary + In-Memory Fallback
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>Real-Time Protocol</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--admin-gold)', marginTop: 4 }}>
              Socket.IO WebSockets
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: 2 }}>
              Heartbeat Interval: 25 seconds
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 8, border: '1px solid var(--admin-border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-dim)', textTransform: 'uppercase' }}>Inactivity Timeout</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginTop: 4 }}>
              60 Seconds
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: 2 }}>
              Automatic presence decay
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
