/**
 * error.js — Express error-handling middleware.
 *
 * All 5xx errors are logged as structured JSON so that log aggregators
 * (Datadog, Loki, CloudWatch, etc.) can parse and alert on them without
 * needing regex patterns on free-form strings.
 *
 * 4xx errors from known business logic (error.statusCode set explicitly)
 * are NOT logged — they are expected client mistakes, not server problems.
 */

export function notFound(request, response) {
    response.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.path} not found` },
    })
}

export function errorHandler(error, request, response, next) {
    if (response.headersSent) return next(error)

    // Handle malformed JSON bodies
    if (error instanceof SyntaxError && error.status === 400 && error.type === 'entity.parse.failed') {
        return response.status(400).json({
            success: false,
            error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON' },
        })
    }

    // Handle oversized JSON/image payloads cleanly
    if (error.type === 'entity.too.large' || error.status === 413) {
        return response.status(413).json({
            success: false,
            error: { code: 'INVALID_IMAGE_SIZE', message: 'Image must be 4 MB or smaller' },
        })
    }

    const statusCode = error.statusCode || error.status || 500
    const isServerError = statusCode >= 500

    // Structured JSON log for 5xx — parseable by any log aggregator
    if (isServerError) {
        const logEntry = {
            level: 'error',
            timestamp: new Date().toISOString(),
            method: request.method,
            path: request.path,
            statusCode,
            errorCode: error.code || 'INTERNAL_ERROR',
            message: error.message,
            // Only include stack in non-production so secrets aren't leaked in logs
            ...(process.env.NODE_ENV !== 'production' && { stack: error.stack }),
        }
        console.error(JSON.stringify(logEntry))
    }

    response.status(statusCode).json({
        success: false,
        error: {
            code: error.code || 'INTERNAL_ERROR',
            // Hide internal details from clients in production
            message: isServerError ? 'An unexpected error occurred' : error.message,
        },
    })
}
