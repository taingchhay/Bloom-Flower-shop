/**
 * Migration runner (umzug).
 *
 *   npm run migrate          apply all pending migrations
 *   npm run migrate:undo     revert the most recent migration
 *   npm run migrate:status   list applied / pending migrations
 *
 * Applied migrations are recorded in the "SequelizeMeta" table.
 */

import { Umzug, SequelizeStorage } from 'umzug';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import Sequelize from 'sequelize';
import sequelize from '../config/sequelize.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const umzug = new Umzug({
    migrations: {
        glob: ['[0-9]*.js', { cwd: __dirname }],
        resolve: ({ name, path: filePath, context }) => ({
            name,
            up: async () => (await import(pathToFileURL(filePath).href)).up(context),
            down: async () => (await import(pathToFileURL(filePath).href)).down(context),
        }),
    },
    context: { queryInterface: sequelize.getQueryInterface(), Sequelize, sequelize },
    storage: new SequelizeStorage({ sequelize }),
    logger: console,
});

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    const command = process.argv[2] || 'up';
    try {
        if (command === 'up') {
            const applied = await umzug.up();
            console.log(applied.length ? `Applied ${applied.length} migration(s).` : 'Nothing to migrate.');
        } else if (command === 'down') {
            await umzug.down();
        } else if (command === 'status') {
            console.log('Applied:', (await umzug.executed()).map((m) => m.name));
            console.log('Pending:', (await umzug.pending()).map((m) => m.name));
        } else {
            console.error(`Unknown command "${command}". Use up, down or status.`);
            process.exitCode = 1;
        }
    } catch (error) {
        console.error('Migration failed:', error.message);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
}
