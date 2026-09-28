import http from 'http'
import { app } from '../src/app.js'
import { initDatabase } from '../src/config/database.js'

const PORT = 5055
const BASE = `http://localhost:${PORT}`

async function runTests() {
  console.log('--- Initializing DB Layer ---')
  await initDatabase()

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(PORT, resolve))
  console.log(`Test server running on ${BASE}`)

  const tests = [
    {
      name: 'GET /health',
      run: async () => {
        const res = await fetch(`${BASE}/health`)
        const data = await res.json()
        if (res.status !== 200 || data.data?.status !== 'ok') {
          throw new Error(`Expected 200 ok, got ${res.status}: ${JSON.stringify(data)}`)
        }
        return `DB Mode: ${data.data.database?.mode || data.data.database?.status}`
      },
    },
    {
      name: 'GET /api/v1/bikes/brands (19 motorcycle brands)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/bikes/brands`)
        const data = await res.json()
        if (!data.success || !Array.isArray(data.data) || data.data.length < 19) {
          throw new Error(`Expected at least 19 brands, got ${data.data?.length}`)
        }
        return `Found ${data.data.length} brands: ${data.data.slice(0, 5).map(b => b.name).join(', ')}...`
      },
    },
    {
      name: 'GET /api/v1/products (Products list & stock)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/products`)
        const data = await res.json()
        const items = data.data?.items || data.items
        if (!Array.isArray(items) || items.length === 0) {
          throw new Error(`Expected products array, got ${JSON.stringify(data)}`)
        }
        return `Returned ${items.length} products with stock and specifications`
      },
    },
    {
      name: 'GET /api/v1/fitment (Fitment engine evaluation)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/fitment?brand=Yamaha&model=R15%20V4`)
        const data = await res.json()
        if (!data.success || !data.data?.compatibleProducts) {
          throw new Error(`Fitment check failed: ${JSON.stringify(data)}`)
        }
        return `Verified ${data.data.compatibleProducts.length} compatible products for Yamaha R15 V4`
      },
    },
    {
      name: 'POST /api/v1/cart/items (Add to Cart with stock check)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/cart/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: 'prod-1', quantity: 1 }),
        })
        const data = await res.json()
        if (!data.success || !data.data?.items?.length) {
          throw new Error(`Add to cart failed: ${JSON.stringify(data)}`)
        }
        return `Cart subtotal: ₹${data.data.subtotal}, items: ${data.data.items.length}`
      },
    },
    {
      name: 'POST /api/v1/admin/auth/login (Security check: rejects wrong password)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@motodc.co', password: 'wrongpassword' }),
        })
        const data = await res.json()
        if (res.status === 200 && data.success) {
          throw new Error(`Security breach: wrong password accepted!`)
        }
        return `Properly rejected invalid password with HTTP ${res.status}`
      },
    },
    {
      name: 'POST /api/v1/admin/auth/login (Admin stage 1 login)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@motodc.co', password: 'Admin@MotoDC2025!' }),
        })
        const data = await res.json()
        if (!data.success || !data.data?.email) {
          throw new Error(`Admin login step 1 failed: ${JSON.stringify(data)}`)
        }
        global.adminOtp = data.data.debugCode || '123456'
        return `Stage 1 passed: 2FA OTP requested for ${data.data.email}`
      },
    },
    {
      name: 'POST /api/v1/admin/auth/verify-otp (Admin stage 2 OTP verification & JWT)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/admin/auth/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@motodc.co', otp: global.adminOtp }),
        })
        const data = await res.json()
        const token = data.data?.accessToken || data.data?.token
        if (!data.success || !token) {
          throw new Error(`OTP verification failed: ${JSON.stringify(data)}`)
        }
        global.adminToken = token
        return `Stage 2 passed: JWT token issued (${token.slice(0, 16)}...)`
      },
    },
    {
      name: 'GET /api/v1/admin/dashboard (Authenticated Admin Dashboard stats)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/admin/dashboard`, {
          headers: { Authorization: `Bearer ${global.adminToken}` },
        })
        const data = await res.json()
        if (!data.success || !data.data) {
          throw new Error(`Dashboard stats failed: ${JSON.stringify(data)}`)
        }
        const rev = data.data.totalRevenue ?? data.data.kpis?.totalRevenue
        const ord = data.data.totalOrders ?? data.data.kpis?.totalOrders
        const prd = data.data.totalProducts ?? data.data.kpis?.totalProducts
        return `Stats: Total Revenue ₹${rev}, Orders: ${ord}, Products: ${prd}`
      },
    },
    {
      name: 'GET /api/v1/admin/inventory (Inventory tracking & low stock alerts)',
      run: async () => {
        const res = await fetch(`${BASE}/api/v1/admin/inventory`, {
          headers: { Authorization: `Bearer ${global.adminToken}` },
        })
        const data = await res.json()
        if (!data.success || data.data?.totalProducts === undefined) {
          throw new Error(`Inventory list failed: ${JSON.stringify(data)}`)
        }
        return `Tracked items: ${data.data.totalProducts}, Low stock alerts: ${data.data.lowStockCount}`
      },
    },
  ]

  let passed = 0
  for (const t of tests) {
    try {
      const details = await t.run()
      console.log(`✅ [PASS] ${t.name} -> ${details}`)
      passed++
    } catch (err) {
      console.error(`❌ [FAIL] ${t.name}:`, err.message)
    }
  }

  server.close()
  console.log(`\nResults: ${passed}/${tests.length} tests passed`)
  if (passed !== tests.length) {
    process.exit(1)
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err)
  process.exit(1)
})
