/**
 * Product image upload: max 2 MB, checked by content (not extension),
 * re-encoded to WebP without metadata, stored via the storage service.
 */

import multer from 'multer';
import { getStorage } from '../services/storage/index.js';
import { processProductImage } from '../services/images.js';
import models from '../models/index.js';

export { UPLOAD_DIR } from '../services/storage/drivers/local.js';

export const uploadImage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
}).single('image');

/** @route POST /api/admin/uploads (multipart field "image") */
export const handleUpload = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No image uploaded' });
        const webp = await processProductImage(req.file.buffer);
        const storage = getStorage();
        const { url, key } = await storage.save(webp, { contentType: 'image/webp', extension: 'webp' });
        // Tracked as "pending" until a product is saved with it (see uploads:cleanup)
        await models.Upload.create({ key, url, driver: storage.name, status: 'pending' });
        res.status(201).json({ success: true, data: { url } });
    } catch (error) {
        next(error);
    }
};
