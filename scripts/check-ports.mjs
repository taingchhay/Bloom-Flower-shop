// Runs before `npm run dev`: makes sure the ports are free and explains how to free them.
// The ports come from API_PORT / WEB_PORT (backend/.env); see README "Run it locally".
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { readEnvFile, resolveDevPorts } from './env-file.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = readEnvFile(path.join(root, 'backend', '.env'));
const { api, web } = resolveDevPorts(root);

// A setting from the shell environment is changed there; otherwise in the file it came from
const where = ({ source }) => (source === 'the environment' ? 'in your shell' : `in ${source}`);
const ports = [
    { port: api.port, what: 'the API (backend)', fix: `set API_PORT to a free port ${where(api)}` },
    { port: web.port, what: 'the front end (Vite)', fix: `set WEB_PORT to a free port ${where(web)}` },
];
if (env.LOCAL_DB === 'embedded') {
    ports.push({ port: Number(env.PGPORT) || 5434, what: 'the local database', fix: 'set PGPORT to a free port in backend/.env' });
}

// A port is busy if anything answers on 127.0.0.1 or ::1. (Only trying to bind is
// not enough on Windows: a program on ::1 alone doesn't block a bind on 0.0.0.0.)
const answers = (port, host) => new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (result) => { socket.destroy(); resolve(result); };
    socket.setTimeout(500, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
});
const isFree = async (port) => !(await answers(port, '127.0.0.1')) && !(await answers(port, '::1'));

const busy = [];
for (const entry of ports) if (!(await isFree(entry.port))) busy.push(entry);

if (busy.length) {
    console.error('');
    for (const { port, what, fix } of busy) {
        console.error(`✖ Port ${port} (needed for ${what}) is in use by another program. Stop it, or ${fix}.`);
    }
    console.error('');
    console.error('  To see what is using it and stop it (Windows, in Command Prompt or PowerShell):');
    for (const { port } of busy) {
        console.error(`    netstat -ano | findstr :${port}`);
    }
    console.error('    taskkill /PID <the number in the last column> /F');
    console.error('');
    console.error('  It may be an earlier `npm run dev` that is still open — close that terminal with Ctrl+C.');
    console.error('');
    process.exit(1);
}
