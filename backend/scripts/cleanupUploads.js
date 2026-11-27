/**
 * Delete images that were uploaded in the admin form but never saved on a
 * product ("pending" uploads older than a threshold). Works with any storage
 * driver: each file is removed through the driver it was stored with.
 *
 *   npm run uploads:cleanup -- --dry-run                # show what would be removed
 *   npm run uploads:cleanup -- --older-than=24h         # remove (default threshold 24h)
 *
 * Safety: a pending upload that any product or past order references is never
 * deleted; it is marked "attached" instead. Schedule it daily (see DEPLOYMENT.md).
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { Op } from 'sequelize';
import models from '../models/index.js';
import { createStorage } from '../services/storage/index.js';
import { durationToMs } from '../utils/duration.js';

/**
 * @param {{ dryRun?: boolean, olderThanMs?: number, now?: Date, getDriver?: Function, log?: Function }} options
 * @returns {{ checked: number, removed: string[], kept: string[], failed: string[] }}
 */
export async function cleanupUploads({
    dryRun = false,
    olderThanMs = durationToMs('24h'),
    now = new Date(),
    getDriver = (name) => createStorage(name),
    log = console.log,
} = {}) {
    const cutoff = new Date(now.getTime() - olderThanMs);
    const candidates = await models.Upload.findAll({
        where: { status: 'pending', createdAt: { [Op.lt]: cutoff } },
        order: [['createdAt', 'ASC']],
    });
    const result = { checked: candidates.length, removed: [], kept: [], failed: [] };
    log(`${candidates.length} pending upload(s) older than ${cutoff.toISOString()}${dryRun ? ' (dry run: nothing will be deleted)' : ''}`);

    const drivers = new Map();
    for (const upload of candidates) {
        const [inProducts, inOrders] = await Promise.all([
            models.Flower.count({ where: { image: upload.url } }),
            models.OrderItem.count({ where: { flowerImage: upload.url } }),
        ]);
        if (inProducts > 0 || inOrders > 0) {
            result.kept.push(upload.url);
            log(`  KEEP     ${upload.url} (still used by ${inProducts ? 'a product' : 'an order'})`);
            if (!dryRun) await upload.update({ status: 'attached', attachedAt: now });
            continue;
        }

        if (dryRun) {
            result.removed.push(upload.url);
            log(`  WOULD DELETE  ${upload.url}`);
            continue;
        }

        try {
            if (!drivers.has(upload.driver)) drivers.set(upload.driver, getDriver(upload.driver));
            await drivers.get(upload.driver).remove(upload.key);
            await upload.destroy();
            result.removed.push(upload.url);
            log(`  DELETED  ${upload.url}`);
        } catch (error) {
            result.failed.push(upload.url);
            log(`  FAILED   ${upload.url}: ${error.message}`);
        }
    }

    log(`Done: ${result.removed.length} ${dryRun ? 'would be deleted' : 'deleted'}, ${result.kept.length} kept (in use), ${result.failed.length} failed.`);
    return result;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    const dryRun = process.argv.includes('--dry-run');
    const olderThanArg = process.argv.find((a) => a.startsWith('--older-than='))?.split('=')[1] || '24h';
    try {
        const olderThanMs = durationToMs(olderThanArg, NaN);
        if (!Number.isFinite(olderThanMs) || olderThanMs < 60 * 60 * 1000) {
            throw new Error('--older-than must be at least 1h (e.g. 24h, 7d), so an admin still filling in the form never loses their upload');
        }
        const result = await cleanupUploads({ dryRun, olderThanMs });
        if (result.failed.length) process.exitCode = 1;
    } catch (error) {
        console.error(`uploads:cleanup failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        await models.sequelize.close();
    }
}
