import crypto from 'crypto'
import { query, memDb } from '../config/database.js'
import { comparePassword, hashPassword } from '../utils/password.js'
import { signAccessToken, signRefreshToken } from '../utils/jwt.js'
import { env } from '../config/env.js'

// In-memory OTP storage: email -> { otpHash, expiresAt, attempts }
const otpStore = new Map()

export async function registerCustomer({ username, email, password }) {
  const existing = await query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username])
  if (existing.length > 0) {
    const error = new Error('Username or email is already registered')
    error.statusCode = 409
    error.code = 'USER_EXISTS'
    throw error
  }

  const passwordHash = await hashPassword(password)
  const result = await query(
    `INSERT INTO users (username, email, password_hash, role, account_status, registration_date)
     VALUES (?, ?, ?, 'CUSTOMER', 'ACTIVE', NOW())`,
    [username, email, passwordHash]
  )

  const newUserId = result.insertId || memDb.users.length + 1
  if (!result.insertId) {
    memDb.users.push({
      user_id: newUserId,
      username,
      email,
      password_hash: passwordHash,
      role: 'CUSTOMER',
      account_status: 'ACTIVE',
      registration_date: new Date(),
      last_login_at: new Date(),
    })
  }

  const user = { user_id: newUserId, username, email, role: 'CUSTOMER' }
  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)

  return { user, accessToken, refreshToken }
}

export async function loginCustomer({ emailOrUsername, password, ipAddress, userAgent }) {
  const users = await query(
    `SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1`,
    [emailOrUsername, emailOrUsername]
  )

  if (users.length === 0) {
    await recordLoginLog(null, ipAddress, userAgent, 'FAILED', 'User not found')
    const error = new Error('Invalid email or password')
    error.statusCode = 401
    throw error
  }

  const user = users[0]
  if (user.account_status !== 'ACTIVE') {
    await recordLoginLog(user.user_id, ipAddress, userAgent, 'FAILED', `Account is ${user.account_status}`)
    const error = new Error(`Account is currently ${user.account_status.toLowerCase()}. Please contact support.`)
    error.statusCode = 403
    throw error
  }

  const isMatch = await comparePassword(password, user.password_hash)
  if (!isMatch) {
    await recordLoginLog(user.user_id, ipAddress, userAgent, 'FAILED', 'Incorrect password')
    const error = new Error('Invalid email or password')
    error.statusCode = 401
    throw error
  }

  await query('UPDATE users SET last_login_at = NOW() WHERE user_id = ?', [user.user_id])
  await recordLoginLog(user.user_id, ipAddress, userAgent, 'SUCCESS', null)

  const payload = {
    userId: user.user_id,
    username: user.username,
    email: user.email,
    role: user.role,
  }

  const accessToken = signAccessToken(payload)
  const refreshToken = signRefreshToken(payload)

  return {
    user: payload,
    accessToken,
    refreshToken,
  }
}

export async function initiateAdminLogin({ email, password, ipAddress, userAgent }) {
  const users = await query(`SELECT * FROM users WHERE email = ? LIMIT 1`, [email])
  if (users.length === 0) {
    await recordLoginLog(null, ipAddress, userAgent, 'FAILED', 'Admin account not found')
    const error = new Error('Invalid admin credentials')
    error.statusCode = 401
    throw error
  }

  const admin = users[0]
  if (admin.role !== 'ADMIN' && admin.role !== 'MANAGER') {
    await recordLoginLog(admin.user_id, ipAddress, userAgent, 'FAILED', 'Non-admin role attempt')
    const error = new Error('Access denied: Administrative privileges required')
    error.statusCode = 403
    throw error
  }

  if (admin.account_status !== 'ACTIVE') {
    await recordLoginLog(admin.user_id, ipAddress, userAgent, 'FAILED', 'Account inactive')
    const error = new Error('Admin account is inactive')
    error.statusCode = 403
    throw error
  }

  const isMatch = await comparePassword(password, admin.password_hash)
  if (!isMatch) {
    await recordLoginLog(admin.user_id, ipAddress, userAgent, 'FAILED', 'Invalid password')
    const error = new Error('Invalid admin credentials')
    error.statusCode = 401
    throw error
  }

  // Generate cryptographically secure 6-digit OTP
  const rawOtp = crypto.randomInt(100000, 999999).toString()
  const otpHash = crypto.createHash('sha256').update(rawOtp).digest('hex')
  const expiresAt = Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000

  otpStore.set(admin.email.toLowerCase(), {
    otpHash,
    expiresAt,
    userId: admin.user_id,
    role: admin.role,
    username: admin.username,
    attempts: 0,
  })

  console.log(`\n======================================================`)
  console.log(`🔑 [MOTO DC ADMIN 2FA OTP] for ${admin.email}: ${rawOtp}`)
  console.log(`Expires in ${env.OTP_EXPIRY_MINUTES} minutes.`)
  console.log(`======================================================\n`)

  return {
    email: admin.email,
    expiresIn: env.OTP_EXPIRY_MINUTES * 60,
    devOtp: process.env.NODE_ENV === 'development' ? rawOtp : undefined,
  }
}

export async function verifyAdminOtp({ email, otp, ipAddress, userAgent }) {
  const record = otpStore.get(email.toLowerCase())
  if (!record) {
    const error = new Error('No OTP requested or session expired. Please login again.')
    error.statusCode = 400
    throw error
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email.toLowerCase())
    const error = new Error('OTP has expired. Please request a new one.')
    error.statusCode = 400
    throw error
  }

  const providedHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex')
  if (providedHash !== record.otpHash) {
    record.attempts += 1
    if (record.attempts >= 5) {
      otpStore.delete(email.toLowerCase())
      await recordLoginLog(record.userId, ipAddress, userAgent, 'FAILED', 'Too many invalid OTP attempts')
      const error = new Error('Too many invalid attempts. Please start login again.')
      error.statusCode = 400
      throw error
    }
    const error = new Error('Invalid verification code.')
    error.statusCode = 400
    throw error
  }

  // Clear OTP once used
  otpStore.delete(email.toLowerCase())

  await query('UPDATE users SET last_login_at = NOW() WHERE user_id = ?', [record.userId])
  await recordLoginLog(record.userId, ipAddress, userAgent, 'SUCCESS', null)

  const payload = {
    userId: record.userId,
    username: record.username,
    email,
    role: record.role,
  }

  const accessToken = signAccessToken(payload)
  const refreshToken = signRefreshToken(payload)

  return {
    user: payload,
    accessToken,
    refreshToken,
    expiresIn: 3600,
  }
}

export async function recordLoginLog(userId, ipAddress, userAgent, status, failureReason) {
  try {
    await query(
      `INSERT INTO login_logs (user_id, login_time, ip_address, user_agent, login_status, failure_reason)
       VALUES (?, NOW(), ?, ?, ?, ?)`,
      [userId || null, ipAddress || '127.0.0.1', userAgent || 'Browser', status, failureReason || null]
    )
    if (memDb) {
      memDb.loginLogs.push({
        login_id: memDb.loginLogs.length + 1,
        user_id: userId,
        login_time: new Date(),
        logout_time: null,
        ip_address: ipAddress || '127.0.0.1',
        user_agent: userAgent || 'Browser',
        login_status: status,
        failure_reason: failureReason,
      })
    }
  } catch (err) {
    console.error('[Login Log Error]', err.message)
  }
}
