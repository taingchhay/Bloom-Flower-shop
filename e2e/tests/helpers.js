import pg from 'pg';

// The e2e servers run on their own ports (default 3100/5179) so they can run next to `npm run dev`
export const API = (process.env.E2E_API_URL || `http://localhost:${process.env.API_PORT || 3100}/api`).replace(/\/$/, '');
export const SEED_PASSWORD = process.env.SEED_PASSWORD || 'bloomshop-dev-123';
export const ADMIN = { email: 'admin@example.com', password: SEED_PASSWORD };

/** Direct access to the disposable test database (read queued emails, etc.). */
export async function withDb(fn) {
    const client = new pg.Client({ connectionString: process.env.E2E_DATABASE_URL || 'postgres://bloom:bloomlocal@127.0.0.1:54329/bloomshop_dev' });
    await client.connect();
    try {
        return await fn(client);
    } finally {
        await client.end();
    }
}

/** Latest queued email to an address (the outbox holds every email). */
export async function latestEmail(to, { subject, timeoutMs = 10_000 } = {}) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const row = await withDb(async (db) => (await db.query(
            'SELECT subject, text FROM email_outbox WHERE "to" = $1 AND ($2::text IS NULL OR subject ILIKE $2) ORDER BY id DESC LIMIT 1',
            [to, subject ? `%${subject}%` : null]
        )).rows[0]);
        if (row) return row;
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`No email to ${to}${subject ? ` matching "${subject}"` : ''}`);
}

/** CSRF header for API calls made with a page's own cookies (page.request). */
export async function csrfHeader(request) {
    const { csrfToken } = await (await request.get(`${API}/auth/csrf`)).json();
    return { 'X-CSRF-Token': csrfToken };
}

/** Sign a browser context in through the API (faster than the form). */
export async function apiLogin(request, { email, password }) {
    const res = await request.post(`${API}/auth/login`, { headers: await csrfHeader(request), data: { email, password } });
    if (!res.ok()) throw new Error(`login failed for ${email}: ${res.status()}`);
}

export const unique = (prefix) => `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
