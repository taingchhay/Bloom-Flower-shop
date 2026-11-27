/** Local disk storage: backend/uploads/<key>, served by app.js at /uploads/<key>. */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomKey } from '../keys.js';

export const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'uploads');

const KEY_PATTERN = /^[\w.-]+$/; // flat names only: no slashes, no ".." traversal

export function createLocalDriver({ dir = UPLOAD_DIR, publicBase = process.env.PUBLIC_API_URL || '' } = {}) {
    const base = publicBase.replace(/\/$/, '');
    const fileFor = (key) => {
        if (!KEY_PATTERN.test(key) || key.includes('..')) throw new Error('Invalid storage key');
        return path.join(dir, key);
    };

    return {
        name: 'local',
        dir,
        async save(buffer, { extension = 'webp' } = {}) {
            const key = randomKey(extension);
            await fs.mkdir(dir, { recursive: true });
            await fs.writeFile(fileFor(key), buffer);
            return { key, url: `${base}/uploads/${key}` };
        },
        async remove(key) {
            await fs.rm(fileFor(key), { force: true });
        },
        async read(key) {
            return fs.readFile(fileFor(key));
        },
        keyFromUrl(url) {
            if (typeof url !== 'string') return null;
            const prefixes = ['/uploads/', ...(base ? [`${base}/uploads/`] : [])];
            const prefix = prefixes.find((p) => url.startsWith(p));
            if (!prefix) return null;
            const key = url.slice(prefix.length);
            return KEY_PATTERN.test(key) && !key.includes('..') ? key : null;
        },
    };
}
