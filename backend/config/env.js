/**
 * Environment loading and validation.
 *
 * Loads `.env` by default. Set ENV_FILE to load a different file
 * (e.g. ENV_FILE=.env.local for a local throwaway database).
 *
 * Import this module before anything that reads process.env.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
    path: process.env.ENV_FILE
        ? path.resolve(process.cwd(), process.env.ENV_FILE)
        : path.join(__dirname, '..', '.env'),
    quiet: true,
});

const REQUIRED = ['JWT_USER_SECRET', 'PGHOST', 'PGDATABASE', 'PGUSER'];

/**
 * Throws if a required variable is missing. Called once at startup so a
 * misconfigured server fails immediately instead of on the first request.
 */
export function assertRequiredEnv() {
    const missing = REQUIRED.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
}

export const isProduction = process.env.NODE_ENV === 'production';

export const DEFAULT_API_PORT = 3000;
export const DEFAULT_WEB_PORT = 3001;

const toPort = (value) => {
    const port = Number(value);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
};

/**
 * Ports and the local URLs that depend on them, from one place.
 *   API_PORT  the API's port (default 3000). PORT is used when API_PORT is unset,
 *             because hosting platforms set PORT for you.
 *   WEB_PORT  the shop's (Vite) port (default 3001)
 * CORS_ORIGINS and FRONTEND_URL follow WEB_PORT unless set explicitly.
 */
export function resolvePorts(env = process.env) {
    const apiPort = toPort(env.API_PORT) ?? toPort(env.PORT) ?? DEFAULT_API_PORT;
    const webPort = toPort(env.WEB_PORT) ?? DEFAULT_WEB_PORT;
    const webUrl = `http://localhost:${webPort}`;
    const corsOrigins = (env.CORS_ORIGINS || webUrl).split(',').map((o) => o.trim()).filter(Boolean);
    return {
        apiPort,
        webPort,
        corsOrigins,
        frontendUrl: (env.FRONTEND_URL || webUrl).replace(/\/$/, ''),
    };
}

/**
 * Express "trust proxy" setting from TRUST_PROXY (off when unset).
 *   1, 2 …            number of proxy hops in front of the app (Render/Railway/Fly: 1)
 *   true / false      trust every proxy / none (avoid true: clients could spoof their IP)
 *   loopback, 10.0.0.0/8, …  comma-separated names or subnets
 */
export function trustProxySetting(value = process.env.TRUST_PROXY) {
    if (value === undefined || value === '' || value === 'false' || value === '0') return false;
    if (value === 'true') return true;
    if (/^\d+$/.test(value)) return Number(value);
    return value.split(',').map((s) => s.trim()).filter(Boolean);
}
