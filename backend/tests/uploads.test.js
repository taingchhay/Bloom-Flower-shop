import { describe, it, expect } from 'vitest';
import os from 'os';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { detectImageType, processProductImage } from '../services/images.js';
import { createLocalDriver } from '../services/storage/drivers/local.js';
import { createS3Driver } from '../services/storage/drivers/s3.js';

const makeJpegWithGps = (width = 2400) => sharp({ create: { width, height: 1200, channels: 3, background: '#be3f6a' } })
    .jpeg()
    .withExif({ IFD0: { Make: 'TestCam', Copyright: 'secret-owner' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '11/1 33/1 0/1' } })
    .toBuffer();

describe('image checks', () => {
    it('detects types from content, not names', async () => {
        const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).png().toBuffer();
        const webp = await sharp(png).webp().toBuffer();
        expect(detectImageType(await makeJpegWithGps(20))).toBe('jpeg');
        expect(detectImageType(png)).toBe('png');
        expect(detectImageType(webp)).toBe('webp');
        expect(detectImageType(Buffer.from('<?php echo "not an image"; ?>'))).toBeNull();
        expect(detectImageType(Buffer.from('GIF89a......'))).toBeNull();
    });

    it('rejects a renamed non-image file', async () => {
        await expect(processProductImage(Buffer.from('MZ fake executable renamed to photo.jpg'))).rejects.toMatchObject({ status: 400 });
    });

    it('rejects a file that starts like a JPEG but is corrupt', async () => {
        await expect(processProductImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]))).rejects.toMatchObject({ status: 400 });
    });

    it('re-encodes to WebP, caps width at 1600px and strips EXIF/GPS metadata', async () => {
        const input = await makeJpegWithGps();
        expect((await sharp(input).metadata()).exif).toBeTruthy();

        const output = await processProductImage(input);
        const meta = await sharp(output).metadata();
        expect(meta.format).toBe('webp');
        expect(meta.width).toBe(1600);
        expect(meta.exif).toBeUndefined();
        expect(output.includes(Buffer.from('secret-owner'))).toBe(false);
    });
});

describe('local storage driver', () => {
    it('saves under a random name, maps URLs back to keys and removes files', async () => {
        const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bloom-uploads-'));
        const driver = createLocalDriver({ dir, publicBase: '' });
        const a = await driver.save(Buffer.from('a'));
        const b = await driver.save(Buffer.from('b'));
        expect(a.key).not.toBe(b.key);
        expect(a.url).toBe(`/uploads/${a.key}`);
        expect(driver.keyFromUrl(a.url)).toBe(a.key);
        expect(driver.keyFromUrl('/images/flowers/red-rose-bouquet.webp')).toBeNull();
        expect(driver.keyFromUrl('/uploads/../.env')).toBeNull();
        await driver.remove(a.key);
        await expect(fs.access(path.join(dir, a.key))).rejects.toThrow();
        await expect(driver.remove('../outside.txt')).rejects.toThrow('Invalid storage key');
        await fs.rm(dir, { recursive: true, force: true });
    });
});

describe('S3 storage driver', () => {
    it('uploads with content type and long cache, and deletes by key', async () => {
        const sent = [];
        const client = { send: async (command) => { sent.push(command); return {}; } };
        const driver = createS3Driver({ S3_BUCKET: 'shop', S3_PUBLIC_BASE_URL: 'https://images.example.com/' }, client);

        const { key, url } = await driver.save(Buffer.from('x'), { contentType: 'image/webp' });
        expect(key).toMatch(/^flowers\/\d+-[0-9a-f]{16}\.webp$/);
        expect(url).toBe(`https://images.example.com/${key}`);
        expect(sent[0].input).toMatchObject({ Bucket: 'shop', Key: key, ContentType: 'image/webp', CacheControl: expect.stringContaining('immutable') });

        expect(driver.keyFromUrl(url)).toBe(key);
        expect(driver.keyFromUrl('https://elsewhere.example.com/x.webp')).toBeNull();
        await driver.remove(key);
        expect(sent[1].constructor.name).toBe('DeleteObjectCommand');
        expect(sent[1].input).toMatchObject({ Bucket: 'shop', Key: key });
    });

    it('refuses to start without configuration', () => {
        expect(() => createS3Driver({})).toThrow(/not configured/);
    });
});
