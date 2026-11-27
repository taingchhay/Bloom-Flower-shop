import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { trustProxySetting } from '../config/env.js';
import { createCsrfToken } from '../middleware/csrf.js';

/** Load a fresh copy of the app (and its in-memory rate-limit store) with the given env. */
async function loadApp(env) {
    vi.resetModules();
    Object.assign(process.env, env);
    return (await import('../app.js')).default;
}

// Login rejects the empty body with 400 after the limiter has counted it; no DB is needed.
const csrf = createCsrfToken();
const hit = (app, ip) => request(app).post('/api/auth/login')
    .set('X-Forwarded-For', ip).set('Cookie', `bloom_csrf=${csrf}`).set('X-CSRF-Token', csrf).send({});

describe('trustProxySetting', () => {
    it('parses hop counts, booleans and subnet lists', () => {
        expect(trustProxySetting(undefined)).toBe(false);
        expect(trustProxySetting('false')).toBe(false);
        expect(trustProxySetting('1')).toBe(1);
        expect(trustProxySetting('true')).toBe(true);
        expect(trustProxySetting('loopback, 10.0.0.0/8')).toEqual(['loopback', '10.0.0.0/8']);
    });
});

describe('auth rate limit behind a proxy', () => {
    afterEach(() => {
        delete process.env.TRUST_PROXY;
        delete process.env.AUTH_RATE_LIMIT;
    });

    it('limits each X-Forwarded-For client separately when TRUST_PROXY=1', async () => {
        const app = await loadApp({ TRUST_PROXY: '1', AUTH_RATE_LIMIT: '3' });
        for (let i = 0; i < 3; i++) expect((await hit(app, '203.0.113.10')).status).toBe(400);
        expect((await hit(app, '203.0.113.10')).status).toBe(429);
        // A different visitor behind the same proxy is not blocked
        expect((await hit(app, '198.51.100.20')).status).toBe(400);
    });

    it('ignores X-Forwarded-For (everyone shares the proxy IP) when trust proxy is off', async () => {
        const app = await loadApp({ TRUST_PROXY: '', AUTH_RATE_LIMIT: '3' });
        for (let i = 0; i < 3; i++) await hit(app, `203.0.113.${i}`);
        expect((await hit(app, '198.51.100.20')).status).toBe(429);
    });
});
