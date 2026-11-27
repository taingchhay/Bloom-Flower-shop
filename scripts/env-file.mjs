// Minimal .env reader for the root helper scripts (no dependencies). Never prints values.
import fs from 'fs';

export function readEnvFile(file) {
    if (!fs.existsSync(file)) return {};
    const env = {};
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
        if (!match) continue;
        let value = match[2];
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        env[match[1]] = value;
    }
    return env;
}

const toPort = (value) => {
    const port = Number(value);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
};

/**
 * The dev ports, looked up the same way as frontend/vite.config.js and backend/config/env.js:
 * the shell environment, then frontend/.env, then backend/.env, then 3000/3001.
 * `source` names the file to change, for error messages.
 */
export function resolveDevPorts(root) {
    const files = [
        ['the environment', process.env],
        ['frontend/.env', readEnvFile(`${root}/frontend/.env`)],
        ['backend/.env', readEnvFile(`${root}/backend/.env`)],
    ];
    const lookup = (keys, fallback) => {
        for (const [source, env] of files) {
            for (const key of keys) {
                const port = toPort(env[key]);
                if (port) return { port, source, key };
            }
        }
        return { port: fallback, source: 'backend/.env', key: keys[0] };
    };
    return { api: lookup(['API_PORT', 'PORT'], 3000), web: lookup(['WEB_PORT'], 3001) };
}
