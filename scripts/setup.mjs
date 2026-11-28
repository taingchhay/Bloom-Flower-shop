// `npm run setup`: install everything and create .env files that don't exist yet.
// Existing .env files are never overwritten. Secret values are never printed.
import { execSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { readEnvFile, resolveDevPorts } from './env-file.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, cwd) => {
    console.log(`\n> ${cmd}   (${path.relative(root, cwd) || '.'})`);
    execSync(cmd, { cwd, stdio: 'inherit' });
};

const [major] = process.versions.node.split('.').map(Number);
if (major < 20) {
    console.error(`✖ Node.js 20 or newer is required (you have ${process.versions.node}). Install the LTS version from https://nodejs.org`);
    process.exit(1);
}

for (const dir of ['.', 'backend', 'frontend', 'e2e']) run('npm install', path.join(root, dir));

/** Replace KEY=... lines (or append them) in env text. */
function setVars(text, values) {
    let out = text;
    for (const [key, value] of Object.entries(values)) {
        const line = `${key}=${value}`;
        const pattern = new RegExp(`^${key}=.*$`, 'm');
        out = pattern.test(out) ? out.replace(pattern, line) : `${out.trimEnd()}\n${line}\n`;
    }
    return out;
}

const created = [];

// backend/.env — local development defaults (built-in local database on port 5434)
const backendEnv = path.join(root, 'backend', '.env');
if (!fs.existsSync(backendEnv)) {
    const example = fs.readFileSync(path.join(root, 'backend', '.env.example'), 'utf8');
    fs.writeFileSync(backendEnv, setVars(example, {
        API_PORT: '3000',
        WEB_PORT: '3001',
        NODE_ENV: 'development',
        PGHOST: '127.0.0.1',
        PGPORT: '5434',
        PGDATABASE: 'bloomshop_dev',
        PGUSER: 'bloom',
        PGPASSWORD: crypto.randomBytes(18).toString('base64url'),
        PG_SSL: 'false',
        LOCAL_DB: 'embedded',
        JWT_USER_SECRET: crypto.randomBytes(48).toString('base64'),
        GOOGLE_CLIENT_ID: '',
        EMAIL_DRIVER: 'console',
        STORAGE_DRIVER: 'local',
    }));
    created.push('backend/.env (local development settings, new random secrets)');
}

// frontend/.env
const frontendEnv = path.join(root, 'frontend', '.env');
if (!fs.existsSync(frontendEnv)) {
    const googleClientId = readEnvFile(backendEnv).GOOGLE_CLIENT_ID || '';
    const usable = googleClientId && !googleClientId.startsWith('change-me') ? googleClientId : '';
    fs.writeFileSync(frontendEnv, [
        '# Base URL of the BloomShop API (no trailing slash). Not set = http://localhost:API_PORT',
        '# (API_PORT/WEB_PORT are read from backend/.env)',
        '# VITE_API_URL=',
        '# Google OAuth web client ID (empty = Google sign-in hidden)',
        `VITE_GOOGLE_CLIENT_ID=${usable}`,
        '',
    ].join('\n'));
    created.push('frontend/.env');
}

console.log('\n✔ Setup finished.');
if (created.length) console.log(`  Created: ${created.join(', ')}`);
else console.log('  Your existing .env files were left unchanged.');
const { api, web } = resolveDevPorts(root);
console.log(`
Next steps:
  1. npm run migrate      creates the tables in the local database (first time, and after new migrations)
  2. npm run seed         optional: sample flowers and test accounts (local database only)
  3. npm run dev          starts the local database, the API (port ${api.port}) and the shop (port ${web.port})
  4. Open http://localhost:${web.port}   (stop with Ctrl+C)
     Other ports: set API_PORT / WEB_PORT in backend/.env
`);
