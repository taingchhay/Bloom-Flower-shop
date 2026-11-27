import express from 'express';
import { z } from 'zod';

import { getAllFlowers, getCategories, getFlowerById } from '../controllers/flower.controller.js';
import { FLOWER_CATEGORIES } from '../models/Flower.model.js';
import { validate, idParam, pagination } from '../middleware/validate.js';

const router = express.Router();

const listQuery = z.object({
    category: z.enum(FLOWER_CATEGORIES).optional().catch(undefined),
    search: z.string().trim().max(100).optional(),
    sort: z.enum(['newest', 'price-asc', 'price-desc', 'name']).default('newest').catch('newest'),
    featured: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
    ...pagination,
    limit: z.coerce.number().int().min(1).max(100).default(24),
});

router.get('/', validate({ query: listQuery }), getAllFlowers);
router.get('/categories', getCategories);
router.get('/:id', validate({ params: idParam }), getFlowerById);

export default router;
