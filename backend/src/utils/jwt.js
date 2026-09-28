/**
 * utils/jwt.js — JWT utility functions.
 * Uses env.JWT_ACCESS_SECRET for access tokens and env.JWT_REFRESH_SECRET for refresh tokens.
 * No hardcoded secrets — values come from the validated env config.
 */

import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export function signAccessToken(payload) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  })
}

export function signRefreshToken(payload) {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: '30d',
  })
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET)
  } catch {
    return null
  }
}

export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET)
  } catch {
    return null
  }
}
