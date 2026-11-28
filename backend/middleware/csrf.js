/**
 * CSRF protection: signed double-submit token.
 *
 * The session cookie is sent automatically by the browser, so every
 * state-changing request (POST/PUT/PATCH/DELETE) must also carry the CSRF
 * token in the X-CSRF-Token header, matching the bloom_csrf cookie. A forged
 * cross-site form can't read or set either.
 *
 * Tokens are "<random>.<hmac>", so a value planted by another subdomain
 * (cookie injection) is rejected. GET /api/auth/csrf issues one; it is
 * also returned in the body because a front end on a different domain
 * can't read the API's cookies.
 */

import crypto from 'crypto';
import { CSRF_COOKIE, CSRF_HEADER, csrfCookieOptions } from '../config/cookies.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Routes called by other servers (no browser cookies), e.g. a future payment-gateway webhook
export const CSRF_EXEMPT_PREFIXES = ['/api/payments/callback'];

const secret = () => process.env.CSRF_SECRET
    || crypto.createHmac('sha256', process.env.JWT_USER_SECRET || 'missing').update('bloomshop-csrf').digest('hex');

const sign = (value) => crypto.createHmac('sha256', secret()).update(value).digest('base64url');

export function createCsrfToken() {
    const value = crypto.randomBytes(24).toString('base64url');
    return `${value}.${sign(value)}`;
}

export function isValidCsrfToken(token) {
    if (typeof token !== 'string') return false;
    const [value, signature] = token.split('.');
    if (!value || !signature) return false;
    const expected = Buffer.from(sign(value));
    const given = Buffer.from(signature);
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

const sameToken = (a, b) => {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
};

/** GET /api/auth/csrf — reuse a valid existing token, else issue a new one. */
export const issueCsrfToken = (req, res) => {
    const existing = req.cookies?.[CSRF_COOKIE];
    const token = isValidCsrfToken(existing) ? existing : createCsrfToken();
    res.cookie(CSRF_COOKIE, token, csrfCookieOptions());
    res.json({ success: true, csrfToken: token });
};

export const verifyCsrf = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    if (CSRF_EXEMPT_PREFIXES.some((prefix) => req.originalUrl.startsWith(prefix))) return next();

    const cookieToken = req.cookies?.[CSRF_COOKIE];
    const headerToken = req.get(CSRF_HEADER);
    if (cookieToken && headerToken && isValidCsrfToken(cookieToken) && sameToken(cookieToken, headerToken)) {
        return next();
    }
    res.status(403).json({ success: false, message: 'Security check failed. Please refresh the page and try again.', error: 'CSRF_INVALID' });
};
