import { registerCustomer, loginCustomer, initiateAdminLogin, verifyAdminOtp } from '../services/authService.js'

export async function handleRegister(req, res, next) {
  try {
    const { username, email, password } = req.body
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_FAILED', message: 'Username, email, and password are required' },
      })
    }
    const result = await registerCustomer({ username, email, password })
    res.status(201).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function handleCustomerLogin(req, res, next) {
  try {
    const { emailOrUsername, password } = req.body
    if (!emailOrUsername || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_FAILED', message: 'Email/Username and password are required' },
      })
    }
    const ip = req.ip || req.connection.remoteAddress
    const ua = req.headers['user-agent']
    const result = await loginCustomer({ emailOrUsername, password, ipAddress: ip, userAgent: ua })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function handleAdminLogin(req, res, next) {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_FAILED', message: 'Admin email and password are required' },
      })
    }
    const ip = req.ip || req.connection.remoteAddress
    const ua = req.headers['user-agent']
    const result = await initiateAdminLogin({ email, password, ipAddress: ip, userAgent: ua })
    res.json({ success: true, message: 'OTP sent to registered admin email', data: result })
  } catch (err) {
    next(err)
  }
}

export async function handleVerifyAdminOtp(req, res, next) {
  try {
    const { email, otp } = req.body
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_FAILED', message: 'Email and 6-digit OTP code are required' },
      })
    }
    const ip = req.ip || req.connection.remoteAddress
    const ua = req.headers['user-agent']
    const result = await verifyAdminOtp({ email, otp, ipAddress: ip, userAgent: ua })
    res.json({ success: true, message: 'Admin authenticated successfully', data: result })
  } catch (err) {
    next(err)
  }
}

export async function handleGetMe(req, res) {
  res.json({
    success: true,
    data: {
      userId: req.user.userId,
      username: req.user.username,
      email: req.user.email,
      role: req.user.role,
    },
  })
}

export async function handleLogout(req, res) {
  res.json({ success: true, message: 'Logged out successfully' })
}
