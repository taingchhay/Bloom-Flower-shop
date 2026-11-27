import express from 'express';
import { z } from 'zod';

import { getCart, getCartCount, addToCart, updateCartItem, removeCartItem, clearCart } from '../controllers/cart.controller.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate, flowerIdParam, quantity } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticateToken);

const cartQuery = z.object({
    fulfillment: z.enum(['delivery', 'pickup']).default('delivery').catch('delivery'),
});

router.get('/', validate({ query: cartQuery }), getCart);
router.get('/count', getCartCount);
router.post('/', validate({ body: z.object({ flowerId: z.coerce.number().int().positive(), quantity: quantity.default(1) }) }), addToCart);
router.patch('/:flowerId', validate({ params: flowerIdParam, body: z.object({ quantity }) }), updateCartItem);
router.delete('/:flowerId', validate({ params: flowerIdParam }), removeCartItem);
router.delete('/', clearCart);

export default router;
