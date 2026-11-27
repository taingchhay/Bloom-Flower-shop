/**
 * Request validation with zod.
 *
 *   router.post('/', validate({ body: schema }), handler)
 *
 * Parsed (coerced, trimmed) values replace req.body / req.params, and
 * are stored on req.validated.query (req.query is read-only in Express 5).
 */

import { z } from 'zod';

// Plain-language defaults for checks without their own message (the shop shows them under the
// form fields). Messages set on a schema always win; anything not handled here keeps zod's text.
const sizeLabel = { string: 'characters', array: 'items' };
z.config({
    customError: (issue) => {
        if (issue.input === undefined && (issue.code === 'invalid_type' || issue.code === 'invalid_value')) return 'Required';
        if (issue.code === 'invalid_type') {
            if (issue.expected === 'int') return 'Please enter a whole number';
            if (issue.expected === 'number') return 'Please enter a number';
            return `Expected ${issue.expected}`;
        }
        if (issue.code === 'invalid_value') return `Please choose one of: ${issue.values.join(', ')}`;
        if (issue.code === 'too_small' || issue.code === 'too_big') {
            const small = issue.code === 'too_small';
            const limit = small ? issue.minimum : issue.maximum;
            const unit = sizeLabel[issue.origin];
            if (unit) return `Must be ${small ? 'at least' : 'at most'} ${limit} ${unit}`;
            if (issue.inclusive === false) return `Must be ${small ? 'greater' : 'less'} than ${limit}`;
            return `Must be ${small ? 'at least' : 'at most'} ${limit}`;
        }
        return undefined;
    },
});

export const validate = (schemas) => (req, res, next) => {
    const errors = {};
    req.validated = {};

    for (const part of ['params', 'query', 'body']) {
        if (!schemas[part]) continue;
        const result = schemas[part].safeParse(req[part] ?? {});
        if (!result.success) {
            // One message per field: the first issue (zod 4 can report several for one field)
            for (const issue of result.error.issues) {
                const key = issue.path.join('.') || part;
                if (!(key in errors)) errors[key] = issue.message;
            }
        } else {
            req.validated[part] = result.data;
            if (part !== 'query') req[part] = result.data;
        }
    }

    if (Object.keys(errors).length > 0) {
        return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    next();
};

// Shared building blocks
export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const flowerIdParam = z.object({ flowerId: z.coerce.number().int().positive() });
export const quantity = z.coerce.number().int().min(1, 'Quantity must be at least 1').max(99, 'Quantity cannot exceed 99');
export const optionalText = (max) => z.string().trim().max(max).optional().nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));
export const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
};
