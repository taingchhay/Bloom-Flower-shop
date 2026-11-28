/**
 * S3-compatible storage (AWS S3, Cloudflare R2, Backblaze B2, DigitalOcean Spaces).
 *
 *   S3_ENDPOINT           e.g. https://<account>.r2.cloudflarestorage.com (empty for AWS)
 *   S3_REGION             e.g. auto (R2), us-east-1, sgp1
 *   S3_BUCKET             bucket name
 *   S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY
 *   S3_PUBLIC_BASE_URL    public URL of the bucket/CDN, e.g. https://images.example.com
 *   S3_KEY_PREFIX         optional folder, default "flowers/"
 *   S3_FORCE_PATH_STYLE   "true" for providers that need path-style URLs (e.g. MinIO)
 */

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { randomKey } from '../keys.js';

export function createS3Driver(env = process.env, client) {
    const missing = ['S3_BUCKET', 'S3_REGION', 'S3_PUBLIC_BASE_URL', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].filter((k) => !env[k]);
    if (missing.length && !client) throw new Error(`S3 storage is not configured (missing ${missing.join(', ')})`);

    const s3 = client || new S3Client({
        region: env.S3_REGION,
        ...(env.S3_ENDPOINT && { endpoint: env.S3_ENDPOINT }),
        forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
        credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    });
    const bucket = env.S3_BUCKET;
    const base = (env.S3_PUBLIC_BASE_URL || '').replace(/\/$/, '');
    const prefix = env.S3_KEY_PREFIX ?? 'flowers/';

    const put = async (key, buffer, contentType) => {
        await s3.send(new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: buffer,
            ContentType: contentType,
            // Keys are random and never reused, so files can be cached forever
            CacheControl: 'public, max-age=31536000, immutable',
        }));
        return { key, url: `${base}/${key}` };
    };

    return {
        name: 's3',
        async save(buffer, { contentType = 'image/webp', extension = 'webp' } = {}) {
            return put(`${prefix}${randomKey(extension)}`, buffer, contentType);
        },
        /** Used by images:migrate to keep the original file name. */
        async saveAs(key, buffer, { contentType = 'image/webp' } = {}) {
            return put(`${prefix}${key}`, buffer, contentType);
        },
        async remove(key) {
            await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        },
        keyFromUrl(url) {
            if (typeof url !== 'string' || !base || !url.startsWith(`${base}/`)) return null;
            return url.slice(base.length + 1) || null;
        },
    };
}
