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
        request.user = request.auth
        request.userId = request.auth.userId
        request.userRole = request.auth.role
        request.userEmail = request.auth.email
        return next()
    } catch {
        return response.status(401).json({ success: false, error: { code: 'INVALID_ACCESS_TOKEN', message: 'Access token is invalid or expired' } })
    }
}

export function requireRole(allowedRoles) {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
    return (request, response, next) => {
        requireAuth(request, response, () => {
            if (!roles.includes(request.auth?.role)) {
                return response.status(403).json({
                    success: false,
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Access denied: Administrative privileges required',
                    },
                })
            }
            next()
        })
    }
}

export const requireAdmin = requireRole(['ADMIN', 'SUPER_ADMIN'])
export const requireCustomer = requireRole(['CUSTOMER', 'USER', 'ADMIN', 'SUPER_ADMIN'])

