/**
 * Cookie settings for the session (httpOnly JWT) and CSRF cookies.
 *
 *   COOKIE_SAMESITE  lax (default) | strict | none
 *       lax  — front end and API on the same site (same domain or subdomains
 *              of one domain, e.g. shop.example.com + api.example.com)
 *       none — front end and API on different sites (e.g. *.vercel.app + *.onrender.com);
 *              always sent with Secure. Some browsers block these third-party cookies.
 *   COOKIE_DOMAIN    optional, e.g. ".example.com" to share across subdomains
 *   COOKIE_SECURE    forced on in production and whenever SameSite=none
 */

import './env.js';
import { isProduction } from './env.js';
import { durationToMs } from '../utils/duration.js';

export const SESSION_COOKIE = 'bloom_session';
export const CSRF_COOKIE = 'bloom_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export { durationToMs };

function baseOptions() {
    const sameSite = ['lax', 'strict', 'none'].includes(process.env.COOKIE_SAMESITE) ? process.env.COOKIE_SAMESITE : 'lax';
    return {
        sameSite,
        secure: isProduction || sameSite === 'none' || process.env.COOKIE_SECURE === 'true',
        path: '/',
        ...(process.env.COOKIE_DOMAIN && { domain: process.env.COOKIE_DOMAIN }),
    };
}

export const sessionCookieOptions = () => ({
    ...baseOptions(),
    httpOnly: true,
    maxAge: durationToMs(process.env.JWT_EXPIRES_IN),
});

/** Readable by front-end JS on the same site (double-submit pattern). */
export const csrfCookieOptions = () => ({ ...baseOptions(), httpOnly: false });

/** Options for clearCookie must match (minus maxAge/expires). */
export const clearOptions = (options) => {
    const { maxAge: _maxAge, ...rest } = options;
    return rest;
};
