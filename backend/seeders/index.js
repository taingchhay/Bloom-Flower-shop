/**
 * Development seed data. Run AFTER `npm run migrate`.
 *
 *   npm run seed                 add catalog/users/addresses if missing (no data is deleted)
 *   npm run seed:reset           DROP all tables, recreate, migrate and seed
 *                                (node ./seeders/index.js --force-reset; refused in production)
 */

import '../config/env.js';
import seedFlowers from "./flowerSeed.js";
import userSeed from "./userSeed.js";
import shippingAddressSeed from "./shippingAddressSeed.js";
import sequelize from "../config/sequelize.js";
import { umzug } from '../migrations/run.js';

const forceReset = process.argv.includes('--force-reset');

async function seed() {
    try {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('Refusing to seed with NODE_ENV=production.');
        }

        if (forceReset) {
            console.log(`--force-reset: dropping every table in database "${process.env.PGDATABASE}"`);
            await sequelize.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
            await umzug.up();
        } else {
            const pending = await umzug.pending();
            if (pending.length > 0) {
                throw new Error(`Pending migrations: ${pending.map((m) => m.name).join(', ')}. Run "npm run migrate" first.`);
            }
        }

        await seedFlowers();
        await userSeed();
        await shippingAddressSeed();

        console.log('Seeding completed');
    } catch (error) {
        console.error('Seeding failed:', error.message);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
}

seed();
