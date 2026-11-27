/**
 * Product image processing for uploads.
 *
 * 1. Detect the real type from the file's first bytes (magic numbers);
 *    the extension and the browser's declared type are not trusted.
 * 2. Re-encode with sharp: apply EXIF rotation, strip all metadata
 *    (camera, GPS location), cap the width at 1600px, output WebP.
 */

import sharp from 'sharp';
import { HttpError } from '../middleware/errorHandler.js';

export const MAX_WIDTH = 1600;

/** 'jpeg' | 'png' | 'webp' | null, from the file contents. */
export function detectImageType(buffer) {
    if (!buffer || buffer.length < 12) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
    return null;
}

/** Validates and re-encodes an uploaded image. Returns a WebP buffer. */
export async function processProductImage(buffer) {
    if (!detectImageType(buffer)) {
        throw new HttpError(400, 'That file is not a JPEG, PNG or WebP image');
    }
    try {
        return await sharp(buffer, { failOn: 'error', limitInputPixels: 40_000_000 })
            .rotate() // apply EXIF orientation before metadata is dropped
            .resize({ width: MAX_WIDTH, withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer(); // sharp drops EXIF/GPS/ICC metadata unless asked to keep it
    } catch {
        throw new HttpError(400, 'The image could not be read. It may be damaged.');
    }
}
