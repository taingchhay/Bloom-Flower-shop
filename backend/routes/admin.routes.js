import express from 'express';
import { z } from 'zod';

import { getAllOrders, getOrderById, updateOrderStatus, updatePaymentStatus } from '../controllers/adminOrder.controller.js';
import { getAllFlowers, updateFlower, addFlower, updateStock, deleteFlower } from '../controllers/adminFlower.controller.js';
import { getStats } from '../controllers/adminStats.controller.js';
import { getUsers } from '../controllers/adminUser.controller.js';
import { getEmailDelivery, retryFailedEmail } from '../controllers/adminEmail.controller.js';
import { uploadImage, handleUpload } from '../controllers/upload.controller.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { validate, idParam, optionalText, pagination } from '../middleware/validate.js';
import { FLOWER_CATEGORIES, FLOWER_OCCASIONS } from '../models/Flower.model.js';
import { getStorage } from '../services/storage/index.js';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order.model.js';

const router = express.Router();

// Every admin route requires a valid token AND the admin role
router.use(authenticateToken, requireAdmin);

const stock = z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative').max(100000);

const flowerSchema = z.object({
    name: z.string().trim().min(2, 'Name is required').max(255),
    description: optionalText(5000),
    price: z.coerce.number().positive('Price must be greater than 0').max(100000)
        .transform((v) => Math.round(v * 100) / 100),
    stock,
    image: z.string().trim().max(500)
        .refine((v) => v === '' || v.startsWith('/') || /^https:\/\//.test(v) || Boolean(getStorage().keyFromUrl(v)),
            'Image must be an https:// URL or an uploaded image')
        .optional().nullable().transform((v) => v || null),
    category: z.enum(FLOWER_CATEGORIES, { error: 'Please choose a category' }),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    stemCount: z.coerce.number().int().min(1).max(1000).optional().nullable()
        .or(z.literal('').transform(() => null)),
    colors: optionalText(255),
    size: optionalText(100),
    careInstructions: optionalText(5000),
    occasions: z.array(z.enum(FLOWER_OCCASIONS)).max(FLOWER_OCCASIONS.length).optional()
        .transform((list) => (list && list.length ? list.join(',') : null)),
});

const ordersQuery = z.object({
    ...pagination,
    status: z.enum(ORDER_STATUSES).optional().catch(undefined),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional().catch(undefined),
    needs: z.enum(['payment', 'fulfilment']).optional().catch(undefined),
    search: z.string().trim().max(100).optional(),
});

// Stats & users
router.get('/stats', validate({ query: z.object({ range: z.enum(['7d', '30d', '90d']).default('30d').catch('30d') }) }), getStats);
router.get('/users', validate({ query: z.object({ ...pagination, search: z.string().trim().max(100).optional() }) }), getUsers);

// Email delivery (outbox)
router.get('/emails', getEmailDelivery);
router.post('/emails/:id/retry', validate({ params: idParam }), retryFailedEmail);

// Orders
router.get('/orders', validate({ query: ordersQuery }), getAllOrders);
router.get('/orders/:id', validate({ params: idParam }), getOrderById);
router.patch('/orders/:id/status', validate({ params: idParam, body: z.object({ status: z.enum(ORDER_STATUSES), reason: optionalText(255) }) }), updateOrderStatus);
router.patch('/orders/:id/payment-status', validate({ params: idParam, body: z.object({ paymentStatus: z.enum(PAYMENT_STATUSES) }) }), updatePaymentStatus);

// Flowers
router.get('/flowers', validate({
    query: z.object({
        search: z.string().trim().max(100).optional(),
        status: z.enum(['all', 'active', 'archived']).default('all').catch('all'),
    }),
}), getAllFlowers);
router.post('/flowers', validate({ body: flowerSchema }), addFlower);
router.put('/flowers/:id', validate({ params: idParam, body: flowerSchema }), updateFlower);
router.patch('/flowers/:id/stock', validate({ params: idParam, body: z.object({ stock }) }), updateStock);
router.delete('/flowers/:id', validate({ params: idParam }), deleteFlower);

// Image upload
router.post('/uploads', uploadImage, handleUpload);

export default router;
