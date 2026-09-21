import jwt from 'jsonwebtoken'
import { env } from '../config/environment.js'

export function requireAuth(request, response, next) {
    const authorization = request.header('authorization')
    if (!authorization?.startsWith('Bearer ')) {
        return response.status(401).json({ success: false, error: { code: 'AUTHENTICATION_REQUIRED', message: 'A valid access token is required' } })
    }
    try {
        const payload = jwt.verify(authorization.slice(7), env.JWT_ACCESS_SECRET)
        if (!payload || typeof payload.sub !== 'string' || !payload.sub) throw new Error('Invalid subject')
        request.auth = Object.freeze({ userId: payload.sub, role: payload.role, email: payload.email })
        request.userId = request.auth.userId
        request.userRole = request.auth.role
        request.userEmail = request.auth.email
        return next()
    } catch {
        return response.status(401).json({ success: false, error: { code: 'INVALID_ACCESS_TOKEN', message: 'Access token is invalid or expired' } })
    }
}

export function requireRole(role) {
    return (request, response, next) => {
        requireAuth(request, response, () => {
            if (request.auth.role !== role) {
                return response.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource' } })
            }
            next()
        })
    }
}

export const requireAdmin = requireRole('ADMIN')
export const requireCustomer = requireRole('CUSTOMER')
