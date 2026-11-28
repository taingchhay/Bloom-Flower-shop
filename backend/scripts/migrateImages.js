/**
 * Copy uploaded product images from local disk (backend/uploads/) to the
 * configured S3-compatible bucket and update the stored URLs (products and
 * the image snapshots on past order items).
 *
 *   STORAGE_DRIVER=s3 npm run images:migrate -- --dry-run   # show what would happen
 *   STORAGE_DRIVER=s3 npm run images:migrate                # do it
 *
 * Local files are left in place (delete them yourself once you've checked the
 * site). Seed photos under /images/flowers/ ship with the front end and are skipped.
 * Safe to re-run: already-migrated URLs no longer match the local pattern.
 */

import path from 'path';
import { fileURLToPath } from 'url';
import models from '../models/index.js';
import { createStorage } from '../services/storage/index.js';
import { createLocalDriver } from '../services/storage/drivers/local.js';

/**
 * @param {{ dryRun?: boolean, source?: object, target: object, log?: Function }} options
 * @returns {{ planned: number, copied: number, missing: string[], updatedRows: number }}
 */
export async function migrateImages({ dryRun = false, source = createLocalDriver(), target, log = console.log }) {
    const { sequelize } = models;
    const rows = await sequelize.query(`
        SELECT image AS url FROM flowers WHERE image IS NOT NULL
        UNION
        SELECT "flowerImage" AS url FROM order_items WHERE "flowerImage" IS NOT NULL`, { type: sequelize.QueryTypes.SELECT });

    const urls = rows.map((r) => r.url).filter((url) => source.keyFromUrl(url));
    const result = { planned: urls.length, copied: 0, missing: [], updatedRows: 0 };
    log(`${urls.length} local upload(s) referenced in the database${dryRun ? ' (dry run: nothing will change)' : ''}`);

    for (const url of urls) {
        const key = source.keyFromUrl(url);
        let buffer;
        try {
            buffer = await source.read(key);
        } catch {
            result.missing.push(url);
            log(`  MISSING  ${url} (file not found in ${source.dir}; URL left unchanged)`);
            continue;
        }

        if (dryRun) {
            log(`  WOULD COPY  ${url}`);
            continue;
        }

        const saved = target.saveAs
            ? await target.saveAs(key, buffer, { contentType: 'image/webp' })
            : await target.save(buffer, { contentType: 'image/webp' });

        await sequelize.transaction(async (transaction) => {
            const [, flowerCount] = await sequelize.query(
                'UPDATE flowers SET image = :next WHERE image = :url', { replacements: { next: saved.url, url }, transaction });
            const [, itemCount] = await sequelize.query(
                'UPDATE order_items SET "flowerImage" = :next WHERE "flowerImage" = :url', { replacements: { next: saved.url, url }, transaction });
            result.updatedRows += (flowerCount?.rowCount ?? flowerCount ?? 0) + (itemCount?.rowCount ?? itemCount ?? 0);
            // Keep upload tracking (uploads:cleanup) pointing at the new location
            await sequelize.query(
                'UPDATE uploads SET url = :next, key = :key, driver = :driver WHERE url = :url',
                { replacements: { next: saved.url, key: saved.key, driver: target.name || 's3', url }, transaction });
        });
        result.copied++;
        log(`  COPIED  ${url} → ${saved.url}`);
    }

    log(`Done: ${dryRun ? `${result.planned - result.missing.length} would be copied` : `${result.copied} copied, ${result.updatedRows} row(s) updated`}, ${result.missing.length} missing.`);
    return result;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    const dryRun = process.argv.includes('--dry-run');
    try {
        if (process.env.STORAGE_DRIVER !== 's3') {
            throw new Error('Set STORAGE_DRIVER=s3 (and the S3_* variables) to choose where images are copied.');
        }
        const result = await migrateImages({ dryRun, target: createStorage('s3') });
        if (result.missing.length) process.exitCode = 1;
    } catch (error) {
        console.error(`images:migrate failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        await models.sequelize.close();
    }
}
