import './env.js';
import Sequelize from 'sequelize';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * SSL is on by default (hosted Postgres). Set PG_SSL=false for a local DB.
 * PG_SSL_CA_PATH points at the provider's public CA certificate
 * (default: backend/ca.pem).
 */
function sslOptions() {
  if (process.env.PG_SSL === 'false') return {};

  const caPath = process.env.PG_SSL_CA_PATH
    ? path.resolve(process.cwd(), process.env.PG_SSL_CA_PATH)
    : path.join(__dirname, '..', 'ca.pem');

  return {
    ssl: {
      require: true,
      rejectUnauthorized: true,
      ...(fs.existsSync(caPath) && { ca: fs.readFileSync(caPath).toString() }),
    },
  };
}

const sequelize = new Sequelize(
  process.env.PGDATABASE,
  process.env.PGUSER,
  process.env.PGPASSWORD,
  {
    host: process.env.PGHOST,
    port: process.env.PGPORT || 5432,
    dialect: 'postgres',
    pool: {
      max: Number(process.env.PG_POOL_MAX) || 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    dialectOptions: sslOptions(),
    logging: false
  }
);

export default sequelize;
