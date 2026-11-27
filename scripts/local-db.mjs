// Local development database.
//
// When backend/.env has LOCAL_DB=embedded, `npm run dev` starts a private
// PostgreSQL server for development only (data in .local-db/, never committed),
// using the PG* settings from backend/.env. Nothing to install.
// Without LOCAL_DB=embedded it does nothing (you use your own Postgres).
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { readEnvFile } from './env-file.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function localDbSettings() {
    const env = readEnvFile(path.join(root, 'backend', '.env'));
    return {
        enabled: env.LOCAL_DB === 'embedded',
        host: env.PGHOST || '127.0.0.1',
        port: Number(env.PGPORT) || 5434,
        database: env.PGDATABASE || 'bloomshop_dev',
        user: env.PGUSER || 'bloom',
        password: env.PGPASSWORD || 'bloom',
    };
}

export const isListening = (port) => new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' })
        .once('connect', () => { socket.end(); resolve(true); })
        .once('error', () => resolve(false));
});

/** Starts the embedded server (creating it and the database on first run). Returns a stop function. */
export async function startLocalDb({ quiet = false } = {}) {
    const s = localDbSettings();
    if (!['127.0.0.1', 'localhost'].includes(s.host)) {
        throw new Error('LOCAL_DB=embedded only works with PGHOST=127.0.0.1. Fix backend/.env.');
    }
    const { default: EmbeddedPostgres } = await import('embedded-postgres');
    const dataDir = path.join(root, '.local-db');
    const pg = new EmbeddedPostgres({
        databaseDir: dataDir,
        user: s.user,
        password: s.password,
        port: s.port,
        persistent: true,
        initdbFlags: ['--encoding=UTF8', '--locale=C'],
        onLog: () => {},
    });

    if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
        if (!quiet) console.log('Creating the local development database (first run only)…');
        await pg.initialise();
    }
    // A crash can leave a stale lock file behind; nothing is listening, so it's safe to remove
    const pidFile = path.join(dataDir, 'postmaster.pid');
    if (fs.existsSync(pidFile)) fs.rmSync(pidFile);
    await pg.start();

    const client = pg.getPgClient();
    await client.connect();
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [s.database]);
    if (exists.rowCount === 0) {
        await client.query(`CREATE DATABASE "${s.database.replace(/"/g, '')}" ENCODING 'UTF8' TEMPLATE template0`);
        if (!quiet) console.log(`Created database "${s.database}".`);
    }
    await client.end();
    if (!quiet) console.log(`Local database ready on 127.0.0.1:${s.port} (database "${s.database}").`);
    return () => pg.stop();
}

// `npm run db` / part of `npm run dev`: run until Ctrl+C
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const s = localDbSettings();
    if (!s.enabled) {
        console.log('Using the database configured in backend/.env (set LOCAL_DB=embedded to use the built-in local database).');
        process.exit(0);
    }
    try {
        const stop = await startLocalDb();
        const shutdown = async () => {
            try { await stop(); } finally { process.exit(0); }
        };
        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
        setInterval(() => {}, 1 << 30); // keep running until Ctrl+C
    } catch (error) {
        console.error(`✖ The local database could not start: ${error.message}`);
        process.exit(1);
    }
}
