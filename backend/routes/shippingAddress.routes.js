import express from 'express';
import { z } from 'zod';

import { getShippingAddresses, createShippingAddress, updateShippingAddress, deleteShippingAddress } from '../controllers/shippingAddress.controller.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate, idParam, optionalText } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticateToken);

const required = (label, max) => z.string({ error: (issue) => (issue.input === undefined ? `${label} is required` : undefined) })
    .trim().min(1, `${label} is required`).max(max);

const addressSchema = z.object({
    label: optionalText(50),
    recipientName: required('Recipient name', 100),
    recipientPhone: required('Recipient phone', 30).regex(/^[+\d][\d\s-]{5,}$/, 'Please enter a valid phone number'),
    street: required('Street', 255),
    commune: required('Commune', 100),
    city: required('City / district', 100),
    province: required('Province', 100),
    postalCode: optionalText(20),
    country: required('Country', 100).default('Cambodia'),
});

router.get('/', getShippingAddresses);
router.post('/', validate({ body: addressSchema }), createShippingAddress);
router.put('/:id', validate({ params: idParam, body: addressSchema }), updateShippingAddress);
router.delete('/:id', validate({ params: idParam }), deleteShippingAddress);

export default router;
