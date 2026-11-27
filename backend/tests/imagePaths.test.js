/**
 * Every /images/... path used by the seed data or the front-end source must
 * match a real file in frontend/public EXACTLY, including letter case:
 * Windows ignores case, but Linux hosting does not (the image would 404 there).
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FLOWERS } from '../seeders/flowerSeed.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const publicDir = path.join(root, 'frontend', 'public');

/** Case-sensitive existence check, segment by segment. */
function existsExactly(urlPath) {
    let dir = publicDir;
    for (const segment of urlPath.replace(/^\//, '').split('/')) {
        if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(segment)) return false;
        dir = path.join(dir, segment);
    }
    return true;
}

function sourceFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return sourceFiles(full);
        return /\.(jsx?|css|html)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
    });
}

describe('bundled image paths', () => {
    it('every seeded product image exists with the exact file name and case', () => {
        const missing = FLOWERS.map((f) => f.image).filter((p) => !existsExactly(p));
        expect(missing).toEqual([]);
        expect(FLOWERS.every((f) => f.image.startsWith('/images/flowers/'))).toBe(true);
    });

    it('every /images/... path in the front-end source exists exactly', () => {
        const files = [...sourceFiles(path.join(root, 'frontend', 'src')), path.join(root, 'frontend', 'index.html')];
        const referenced = new Set();
        for (const file of files) {
            for (const match of fs.readFileSync(file, 'utf8').matchAll(/['"`(](\/images\/[\w./-]+\.(?:webp|png|jpe?g|svg))/g)) referenced.add(match[1]);
        }
        expect(referenced.size).toBeGreaterThan(5);
        expect([...referenced].filter((p) => !existsExactly(p))).toEqual([]);
    });
});
