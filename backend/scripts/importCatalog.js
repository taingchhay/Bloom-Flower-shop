/**
 * Add the 24 catalog products to a new, empty database (production-safe).
 *
 *   npm run catalog:import
 *
 * Only the products: no test accounts or addresses (unlike `npm run seed`).
 * Does nothing once the flowers table has any rows, so it can run on every
 * deploy (products are archived with isActive = false, never deleted).
 * Run it after `npm run migrate`.
 */

import '../config/env.js';
import models from '../models/index.js';
import { umzug } from '../migrations/run.js';
import seedFlowers from '../seeders/flowerSeed.js';

try {
    const pending = await umzug.pending();
    if (pending.length > 0) throw new Error(`Pending migrations: run "npm run migrate" first (${pending.length} pending)`);
    await seedFlowers();
} catch (error) {
    console.error(`catalog:import failed: ${error.message}`);
    process.exitCode = 1;
} finally {
    await models.sequelize.close();
}
