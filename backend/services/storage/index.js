/**
 * Image storage behind one interface, driver chosen by STORAGE_DRIVER:
 *
 *   local (default) — files in backend/uploads/, served at /uploads (development;
 *                     many hosts wipe local disk on every redeploy)
 *   s3              — any S3-compatible bucket: AWS S3, Cloudflare R2, Backblaze B2,
 *                     DigitalOcean Spaces (S3_* env vars)
 *
 * Driver interface:
 *   save(buffer, { contentType, extension }) → { url, key }
 *   remove(key)                              → removes the file (no error if missing)
 *   keyFromUrl(url)                          → the key if this driver manages the URL, else null
 */

import '../../config/env.js';
import { createLocalDriver } from './drivers/local.js';
import { createS3Driver } from './drivers/s3.js';

export { randomKey } from './keys.js';

let cached;

export function createStorage(name = process.env.STORAGE_DRIVER || 'local') {
    if (name === 's3') return createS3Driver();
    if (name === 'local') return createLocalDriver();
    throw new Error(`Unknown STORAGE_DRIVER "${name}" (use "local" or "s3")`);
}

/** The configured storage driver (created once). */
export function getStorage() {
    if (!cached) cached = createStorage();
    return cached;
}
