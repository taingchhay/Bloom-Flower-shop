/**
 * BloomShop API server.
 *
 * Start-up checks (each prints one clear sentence and exits instead of a stack trace):
 * required settings present → database reachable → no pending migrations → port free.
 * Schema changes are applied only with migrations (`npm run migrate`), never by sync.
 */

import net from 'net';
import { assertRequiredEnv, isProduction, resolvePorts } from './config/env.js';
import sequelize from './config/sequelize.js';
import app from './app.js';
import { umzug } from './migrations/run.js';
import { startEmailWorker, stopEmailWorker } from './services/email/outbox.js';

const PORT = resolvePorts().apiPort; // API_PORT (or PORT on hosting platforms), default 3000

/** Prints a friendly message and exits (no stack trace). */
function fail(message, hint) {
    console.error(`\n✖ ${message}`);
    if (hint) console.error(`  ${hint}`);
    console.error('');
    process.exit(1);
}

/**
 * True if something already answers on this port on 127.0.0.1 or ::1. Binding
 * alone isn't enough on Windows: a program listening only on ::1 (e.g. Vite on
 * "localhost") doesn't stop another from binding the same port on all addresses.
 */
const portAnswers = (port) => Promise.all(['127.0.0.1', '::1'].map((host) => new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (result) => { socket.destroy(); resolve(result); };
    socket.setTimeout(500, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
}))).then((results) => results.some(Boolean));

const portInUseMessage = (port) => [
    `Port ${port} is in use by another program. Stop it, or set API_PORT to a free port in backend/.env.`,
    `To see what is using it on Windows: netstat -ano | findstr :${port}   (stop it with: taskkill /PID <pid> /F)`,
];

const isLocalHost = (host) => ['127.0.0.1', 'localhost', '::1'].includes(host);

async function connectWithRetry() {
    // In development the local database may still be starting (npm run dev starts both)
    const attempts = isProduction ? 3 : 20;
    for (let i = 1; i <= attempts; i++) {
        try {
            await sequelize.authenticate();
            return;
        } catch (error) {
            if (i === attempts) throw error;
            await new Promise((r) => setTimeout(r, 1500));
        }
    }
}

async function startServer() {
    try {
        assertRequiredEnv();
    } catch (error) {
        fail(`${error.message.replace('Missing required environment variables', 'Missing settings in backend/.env')}.`,
            'Copy them from backend/.env.example (or run npm run setup from the repo root).');
    }

    const host = process.env.PGHOST;
    const where = isLocalHost(host)
        ? `PostgreSQL at ${host}:${process.env.PGPORT || 5432} (database "${process.env.PGDATABASE}")`
        : 'the PostgreSQL server configured in backend/.env';
    try {
        await connectWithRetry();
    } catch (error) {
        const reason = /password authentication|role .* does not exist/i.test(error.message) ? 'the user name or password was rejected'
            : /database .* does not exist/i.test(error.message) ? 'the database does not exist'
                : 'it is not reachable';
        fail(`Cannot connect to ${where}: ${reason}.`,
            isLocalHost(host)
                ? 'Start the app with `npm run dev` from the repo root (it starts the local database too), or start your own Postgres and check the PG* settings in backend/.env.'
                : 'Check the PG* settings in backend/.env and that the database server allows connections.');
    }

    let pending = [];
    try {
        pending = await umzug.pending();
    } catch (error) {
        fail(`Could not check the database migrations: ${error.message}.`);
    }
    if (pending.length > 0) {
        fail(`Pending migrations (${pending.length}): run \`npm run migrate\` in backend/ (or from the repo root), then start the server again.`,
            isLocalHost(host) ? '' : 'This is not a local database — back it up first and run `npm run migrate:check` (see DEPLOYMENT.md).');
    }

    if (await portAnswers(PORT)) fail(...portInUseMessage(PORT));

    if (isProduction && process.env.COOKIE_SAMESITE === 'none') {
        console.warn('WARNING: COOKIE_SAMESITE=none — the session cookie is a third-party cookie. Safari and strict privacy '
            + 'settings may block it and users will not stay logged in. Host the front end and API on the same site '
            + '(e.g. shop.example.com + api.example.com) with COOKIE_SAMESITE=lax. See DEPLOYMENT.md.');
    }

    const server = app.listen(PORT, () => {
        console.log(`Database connection established (${isLocalHost(host) ? `${host}:${process.env.PGPORT || 5432}` : 'remote'})`);
        console.log(`API running on http://localhost:${PORT}`);
        // Delivers queued emails with retries (EMAIL_WORKER_ENABLED=false to run it elsewhere)
        if (startEmailWorker()) console.log('Email outbox worker started');
    });

    server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') fail(...portInUseMessage(PORT));
        fail(`The server could not start: ${error.message}`);
    });

    const shutdown = () => {
        stopEmailWorker();
        server.close(() => sequelize.close().finally(() => process.exit(0)));
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
}

startServer();
