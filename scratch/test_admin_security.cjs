// scratch/test_admin_security.cjs
const http = require('http');

function request(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          json = data;
        }
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: json,
        });
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('  MOTO DC — ADMIN SECURITY & PRIVATE ROUTE AUDIT');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
    }
  }

  // TEST 1: Unauthenticated request to GET /api/v1/admin/dashboard → 401
  const res1 = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/dashboard',
    method: 'GET',
  });
  assert(res1.statusCode === 401, `Unauthenticated GET /api/v1/admin/dashboard returns 401 (got ${res1.statusCode})`);
  assert(
    res1.headers['x-robots-tag'] && res1.headers['x-robots-tag'].includes('noindex'),
    `Admin response includes X-Robots-Tag: noindex header (got "${res1.headers['x-robots-tag']}")`
  );

  // TEST 2: Unauthenticated request to other admin endpoints → 401
  const endpoints = [
    '/api/v1/admin/analytics',
    '/api/v1/admin/products',
    '/api/v1/admin/orders',
    '/api/v1/admin/customers',
    '/api/v1/admin/payment-methods',
    '/api/v1/admin/settings',
    '/api/v1/admin/live-users',
    '/api/v1/admin/inventory',
  ];
  for (const ep of endpoints) {
    const res = await request({
      hostname: 'localhost',
      port: 5000,
      path: ep,
      method: 'GET',
    });
    assert(res.statusCode === 401, `Unauthenticated GET ${ep} returns 401 (got ${res.statusCode})`);
  }

  // TEST 3: Wrong admin credentials → Access denied (401)
  const res3 = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@motodc.co', password: 'WrongPassword123!' }
  );
  assert(res3.statusCode === 401, `Wrong admin password returns 401 (got ${res3.statusCode})`);

  // TEST 4: Correct admin credentials → OTP challenge issued (no token yet)
  const res4 = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@motodc.co', password: 'Admin@MotoDC2026!' }
  );
  assert(
    res4.statusCode === 200 && res4.data.success === true,
    `Correct credentials returns 200 and OTP challenge issued`
  );
  const debugCode = res4.data.data?.debugCode;
  assert(Boolean(debugCode), `Development OTP debugCode received for verification: ${debugCode}`);

  // TEST 5: Wrong OTP → Access denied (400/401)
  const res5 = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/auth/verify-otp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@motodc.co', otp: '000000' }
  );
  assert(res5.statusCode === 400 || res5.statusCode === 401, `Wrong OTP returns 400/401 (got ${res5.statusCode})`);

  // TEST 6: Correct OTP → Issues Admin JWT with role === 'ADMIN'
  const res6 = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/auth/verify-otp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@motodc.co', otp: debugCode }
  );
  assert(
    res6.statusCode === 200 && res6.data?.data?.accessToken,
    `Correct OTP returns 200 with accessToken`
  );
  const adminToken = res6.data?.data?.accessToken;
  const adminRefresh = res6.data?.data?.refreshToken;
  const adminUser = res6.data?.data?.user;
  assert(adminUser?.role === 'ADMIN', `User role is ADMIN (got "${adminUser?.role}")`);

  // TEST 7: Admin JWT can access GET /api/v1/admin/dashboard
  const res7 = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/dashboard',
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(res7.statusCode === 200 && res7.data.success === true, `Admin JWT successfully accesses GET /api/v1/admin/dashboard`);

  // TEST 8: Admin GET /api/v1/admin/auth/me returns admin profile
  const res8 = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/auth/me',
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(
    res8.statusCode === 200 && res8.data?.data?.role === 'ADMIN',
    `GET /api/v1/admin/auth/me verifies ADMIN role successfully`
  );

  // TEST 9: Create a customer session and verify Customer JWT is FORBIDDEN (403) from admin endpoints
  const customerOtpReq = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/email-otp/request',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'customer_audit@example.com' }
  );
  const custDebugCode = customerOtpReq.data?.data?.debugCode;

  const customerVerify = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/email-otp/verify',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'customer_audit@example.com', code: custDebugCode }
  );
  const customerToken = customerVerify.data?.data?.accessToken;
  const customerRole = customerVerify.data?.data?.user?.role;
  assert(customerRole === 'CUSTOMER', `Customer user created with role: CUSTOMER`);

  // Attempt admin endpoints with Customer JWT
  const res9 = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/dashboard',
    method: 'GET',
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert(res9.statusCode === 403, `Customer JWT accessing /api/v1/admin/dashboard returns 403 Forbidden (got ${res9.statusCode})`);

  const res9b = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/auth/me',
    method: 'GET',
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert(res9b.statusCode === 403, `Customer JWT accessing /api/v1/admin/auth/me returns 403 Forbidden (got ${res9b.statusCode})`);

  // TEST 10: Admin Logout revokes refresh token
  const res10 = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/auth/logout',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { refreshToken: adminRefresh }
  );
  assert(res10.statusCode === 200 && res10.data.success === true, `Admin logout succeeds and revokes refresh token`);

  console.log('\n====================================================');
  console.log(`  SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');
}

runTests().catch(console.error);
