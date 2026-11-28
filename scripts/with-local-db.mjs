// Runs a backend command (migrate, seed…) with the local database available.
// If LOCAL_DB=embedded and the database isn't running yet, it is started for
// the duration of the command and stopped afterwards.
//
//   node scripts/with-local-db.mjs <npm script in backend/>
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { isListening, localDbSettings, startLocalDb } from './local-db.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = process.argv[2];
const extra = process.argv.slice(3);

const settings = localDbSettings();

// Sample data must never go into a shared/production database by accident
if (script.startsWith('seed') && !['127.0.0.1', 'localhost'].includes(settings.host) && !extra.includes('--allow-remote')) {
    console.error('✖ Refusing to seed: backend/.env points at a database that is not on this computer.');
    console.error('  Sample data is for local development only.');
    process.exit(1);
}

let stop = null;
if (settings.enabled && !(await isListening(settings.port))) {
    try {
        stop = await startLocalDb({ quiet: true });
    } catch (error) {
        console.error(`✖ The local database could not start: ${error.message}`);
        process.exit(1);
    }
}

// Only simple flags are passed through (e.g. --dry-run, --older-than=24h, --force-reset)
const safeArgs = extra.filter((arg) => /^[\w:=.-]+$/.test(arg));
const command = `npm run ${script}${safeArgs.length ? ` -- ${safeArgs.join(' ')}` : ''}`;
const result = spawnSync(command, { cwd: path.join(root, 'backend'), stdio: 'inherit', shell: true });

if (stop) await stop();
process.exit(result.status ?? 1);
