/**
 * Pre-flight check before `npm run migrate` (read-only: changes nothing).
 *
 *   npm run migrate:check
 *
 * Verifies the DB connection, lists pending migrations and checks that
 * orders."orderStatus" is an enum the florist migration can convert.
 * Exits with code 1 if migrating would fail.
 */

import sequelize from '../config/sequelize.js';
import { umzug } from './run.js';
import { findOrderStatusType } from './helpers.js';

const OLD_LABELS = ['processing', 'shipped', 'delivered', 'cancelled'];
const NEW_LABELS = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];

const ok = (msg) => console.log(`  OK    ${msg}`);
const fail = (msg) => console.log(`  FAIL  ${msg}`);
const info = (msg) => console.log(`        ${msg}`);

let problems = 0;

try {
    console.log(`Pre-flight check for database "${process.env.PGDATABASE}"`);
    await sequelize.authenticate();
    ok('connected');

    const pending = (await umzug.pending()).map((m) => m.name);
    ok(pending.length ? `${pending.length} pending migration(s): ${pending.join(', ')}` : 'no pending migrations');

    const tables = (await sequelize.getQueryInterface().showAllTables())
        .map((t) => (typeof t === 'string' ? t : t.tableName));

    if (!tables.includes('orders')) {
        ok('no orders table yet (empty database): the baseline migration will create it');
    } else {
        const status = await findOrderStatusType(sequelize);
        if (!status) {
            fail('orders table exists but has no "orderStatus" column');
            problems++;
        } else if (!status.isEnum) {
            fail(`orders."orderStatus" has type "${status.typeName}", expected an enum`);
            info('The florist migration would stop without changing anything. Convert the column to an enum first.');
            problems++;
        } else {
            ok(`orders."orderStatus" is enum "${status.typeName}" with values: ${status.labels.join(', ')}`);
            const isOld = OLD_LABELS.every((l) => status.labels.includes(l));
            const isNew = NEW_LABELS.every((l) => status.labels.includes(l));
            if (isNew) ok('statuses already use the florist workflow');
            else if (isOld) ok('statuses will be converted (processing → placed/confirmed, shipped → out_for_delivery)');
            else {
                fail('unexpected enum values: neither the original nor the florist set');
                problems++;
            }
            if (status.typeName !== 'enum_orders_orderStatus') {
                info(`Note: the type is not named "enum_orders_orderStatus"; the migration handles this and recreates it under that name.`);
            }
        }
    }
} catch (error) {
    fail(`could not complete the check: ${error.message}`);
    problems++;
} finally {
    await sequelize.close();
}

console.log(problems ? `\n${problems} problem(s) found. Do not run "npm run migrate" until they are fixed.` : '\nAll checks passed. Safe to run "npm run migrate".');
process.exitCode = problems ? 1 : 0;
