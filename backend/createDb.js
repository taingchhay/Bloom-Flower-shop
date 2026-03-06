import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const client = new pg.Client({
  host: 'pg-2722341-sophaltangchhay-8836.a.aivencloud.com',
  port: 24165,
  user: 'avnadmin',
  password: 'AVNS_BhPWhQKNakHiR7XRdPs',
  database: 'defaultdb',
  ssl: {
    rejectUnauthorized: true,
    ca: fs.readFileSync(path.join(__dirname, 'ca.pem')).toString(),
  },
});

async function createDatabase() {
  try {
    await client.connect();
    console.log('✅ Connected to Aiven defaultdb');

    // Drop and recreate flower_shop database for a clean start
    // First terminate existing connections
    await client.query(`
      SELECT pg_terminate_backend(pg_stat_activity.pid)
      FROM pg_stat_activity
      WHERE pg_stat_activity.datname = 'flower_shop'
      AND pid <> pg_backend_pid()
    `);

    const res = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'flower_shop'"
    );

    if (res.rows.length > 0) {
      await client.query('DROP DATABASE flower_shop');
      console.log('🗑️  Dropped existing flower_shop database');
    }

    await client.query('CREATE DATABASE flower_shop');
    console.log('✅ Database "flower_shop" created successfully!');
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

createDatabase();
