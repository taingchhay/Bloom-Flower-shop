import express from 'express';
import { z } from 'zod';

import { createOrder, getOrders, getRecentOrders, getOrderById, setPaymentReference, reorder, cancelOrder } from '../controllers/order.controller.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate, idParam, optionalText } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticateToken);

const createOrderSchema = z.object({
    fulfillmentMethod: z.enum(['delivery', 'pickup']).default('delivery'),
    shippingAddressId: z.coerce.number().int().positive().optional().nullable(),
    deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a delivery date'),
    deliverySlot: z.string().max(20),
    cardMessage: optionalText(200),
    paymentReference: optionalText(100),
}).refine((o) => o.fulfillmentMethod === 'pickup' || o.shippingAddressId, {
    message: 'Please choose a delivery address',
    path: ['shippingAddressId'],
});

router.post('/', validate({ body: createOrderSchema }), createOrder);
router.get('/', getOrders);
router.get('/recent', getRecentOrders);
router.get('/:id', validate({ params: idParam }), getOrderById);
router.patch('/:id/payment-reference', validate({
    params: idParam,
    body: z.object({ paymentReference: z.string().trim().min(1, 'Reference is required').max(100) }),
}), setPaymentReference);
router.post('/:id/reorder', validate({ params: idParam }), reorder);
router.post('/:id/cancel', validate({ params: idParam }), cancelOrder);

export default router;
