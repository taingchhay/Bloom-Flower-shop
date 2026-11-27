import models from '../../models/index.js';
import { getStorage } from './index.js';

/** Marks a tracked upload as used by a product, so uploads:cleanup never removes it. */
export async function markUploadAttached(url, transaction) {
    if (!url) return;
    await models.Upload.update(
        { status: 'attached', attachedAt: new Date() },
        { where: { url, status: 'pending' }, transaction }
    );
}

/**
 * Deletes an uploaded image once nothing points at it any more. Past orders
 * keep a snapshot of the product image (order_items.flowerImage), so a file
 * still shown in order history is kept. Never throws.
 */
export async function removeImageIfUnused(url) {
    try {
        const storage = getStorage();
        const key = storage.keyFromUrl(url);
        if (!key) return false; // not a file we manage (seed photo, external URL)

        const [inProducts, inOrders] = await Promise.all([
            models.Flower.count({ where: { image: url } }),
            models.OrderItem.count({ where: { flowerImage: url } }),
        ]);
        if (inProducts > 0 || inOrders > 0) return false;

        await storage.remove(key);
        await models.Upload.destroy({ where: { url } });
        return true;
    } catch (error) {
        console.error(`[storage] could not remove old image: ${error.message}`);
        return false;
    }
}
