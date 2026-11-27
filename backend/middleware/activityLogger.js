/**
 * Activity Logger Middleware
 *
 * Logs every request with:
 * - Timestamp, method, URL, status, response time
 * - Authenticated user info (extracted from JWT, no verification — logging only)
 * - Client IP and user-agent
 * - Sanitized request body (passwords/tokens redacted; development only)
 *
 * Color coding in console:
 *   Green  → 2xx success
 *   Cyan   → 3xx redirect
 *   Yellow → 4xx client error
 *   Red    → 5xx server error
 */

import jwt from 'jsonwebtoken';

const SENSITIVE_FIELDS = new Set(['password', 'confirmPassword', 'token', 'secret', 'credential', 'cardMessage', 'paymentReference']);

const COLORS = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    cyan: '\x1b[36m',
    dim: '\x1b[2m',
    bold: '\x1b[1m',
};

function statusColor(code) {
    if (code >= 500) return COLORS.red;
    if (code >= 400) return COLORS.yellow;
    if (code >= 300) return COLORS.cyan;
    return COLORS.green;
}

function sanitizeBody(body) {
    if (!body || typeof body !== 'object') return body;
    const sanitized = { ...body };
    for (const field of SENSITIVE_FIELDS) {
        if (sanitized[field] !== undefined) {
            sanitized[field] = '[REDACTED]';
        }
    }
    return sanitized;
}

function extractUser(req) {
    try {
        const token = req.cookies?.bloom_session;
        if (!token) return null;
        // Use decode (not verify) — this is for logging only, not auth enforcement
        const decoded = jwt.decode(token);
        if (!decoded) return null;
        return {
            id: decoded.userId || decoded.id || '?',
            email: decoded.email || '?',
            role: decoded.role || '?',
        };
    } catch {
        return null;
    }
}

export const activityLogger = (req, res, next) => {
    const startedAt = Date.now();
    const ip =
        req.headers['x-forwarded-for']?.split(',')[0].trim() ||
        req.socket?.remoteAddress ||
        'unknown';

    const user = extractUser(req);

    // Capture body NOW (before it might be cleared by stream handlers)
    const bodyCopy = req.body ? { ...req.body } : {};

    // Use res 'finish' event — called after headers + body are flushed.
    // Safer than patching res.send(), especially with Express 5.
    res.on('finish', () => {
        const duration = Date.now() - startedAt;
        const color = statusColor(res.statusCode);
        const timestamp = new Date().toISOString();

        const userLabel = user ? `${user.email} [${user.role}]` : 'anonymous';
        const line = `${color}${COLORS.bold}${req.method}${COLORS.reset} ${req.originalUrl} ${color}${res.statusCode}${COLORS.reset} ${COLORS.dim}${duration}ms${COLORS.reset}`;
        const meta = `${COLORS.dim}│ ip=${ip} │ user=${userLabel} │ ${timestamp}${COLORS.reset}`;

        console.log(`  ${line}`);
        console.log(`    ${meta}`);

        const bodyKeys = Object.keys(bodyCopy);
        // Bodies may contain personal data: only log them outside production
        if (process.env.NODE_ENV !== 'production' && ['POST', 'PUT', 'PATCH'].includes(req.method) && bodyKeys.length > 0) {
            const sanitized = sanitizeBody(bodyCopy);
            console.log(`    ${COLORS.dim}└─ body: ${JSON.stringify(sanitized)}${COLORS.reset}`);
        }
    });

    next();
};
