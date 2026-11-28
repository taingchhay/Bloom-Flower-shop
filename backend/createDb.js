/**
 * DANGER: drops and recreates a whole database.
 *
 * Connection details come from ADMIN_PG* env vars (see .env.example).
 * Refuses to run unless called with --yes-drop-database, and never in production.
 *
 *   node createDb.js --yes-drop-database
 */

import './config/env.js';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dbName = process.env.TARGET_DB_NAME || 'flower_shop';

if (!process.argv.includes('--yes-drop-database')) {
  console.error(`Refusing to run: this script DROPS the database "${dbName}" and all its data.`);
  console.error('Re-run with --yes-drop-database if you are absolutely sure.');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run with NODE_ENV=production.');
  process.exit(1);
}

if (!/^[a-z_][a-z0-9_]*$/.test(dbName)) {
  console.error('TARGET_DB_NAME must be a plain lowercase identifier.');
  process.exit(1);
}

const missing = ['ADMIN_PGHOST', 'ADMIN_PGUSER', 'ADMIN_PGPASSWORD'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing env vars: ${missing.join(', ')}`);
  process.exit(1);
}

const caPath = process.env.PG_SSL_CA_PATH
  ? path.resolve(process.cwd(), process.env.PG_SSL_CA_PATH)
  : path.join(__dirname, 'ca.pem');

const client = new pg.Client({
  host: process.env.ADMIN_PGHOST,
  port: Number(process.env.ADMIN_PGPORT) || 5432,
  user: process.env.ADMIN_PGUSER,
  password: process.env.ADMIN_PGPASSWORD,
  database: process.env.ADMIN_PGDATABASE || 'defaultdb',
  ssl: process.env.PG_SSL === 'false' ? false : {
    rejectUnauthorized: true,
    ...(fs.existsSync(caPath) && { ca: fs.readFileSync(caPath).toString() }),
  },
});

async function createDatabase() {
  try {
    await client.connect();
    console.log("Connected to the admin database");

    // Terminate existing connections to the target database
    await client.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName]
    );

    const res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);

    if (res.rows.length > 0) {
      await client.query(`DROP DATABASE "${dbName}"`);
      console.log(`Dropped existing database "${dbName}"`);
    }

    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Database "${dbName}" created`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

createDatabase();
