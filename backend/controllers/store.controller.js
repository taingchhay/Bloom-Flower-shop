import { publicStoreConfig } from '../config/store.js';
import { earliestDeliveryDate } from '../services/delivery.js';
import { FLOWER_CATEGORIES, FLOWER_OCCASIONS } from '../models/Flower.model.js';

/** @route GET /api/store/config (public) */
export const getStoreConfig = (req, res) => {
    res.json({
        success: true,
        data: {
            ...publicStoreConfig(),
            categories: FLOWER_CATEGORIES,
            occasions: FLOWER_OCCASIONS,
            earliestDeliveryDate: earliestDeliveryDate(),
        },
    });
};
