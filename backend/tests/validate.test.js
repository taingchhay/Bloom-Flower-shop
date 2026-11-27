import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';

/** Runs the middleware on a body; returns the 400 errors, or null when it passed. */
function run(schema, body) {
    let errors = null;
    const res = { status: () => res, json: (payload) => { errors = payload.errors; return res; } };
    validate({ body: schema })({ body }, res, () => {});
    return errors;
}

describe('validate middleware messages (zod 4)', () => {
    const schema = z.object({
        name: z.string().trim().min(2, 'Name is required').max(10),
        quantity: z.coerce.number().int().min(1).max(99),
        method: z.enum(['delivery', 'pickup']),
        note: z.string().max(5).optional(),
    });

    it('keeps messages set on the schema, and uses plain wording for the rest', () => {
        expect(run(schema, {})).toEqual({ name: 'Required', quantity: 'Please enter a number', method: 'Required' });
        expect(run(schema, { name: 'x', quantity: 1.5, method: 'drone', note: 'toolong' })).toEqual({
            name: 'Name is required',
            quantity: 'Please enter a whole number',
            method: 'Please choose one of: delivery, pickup',
            note: 'Must be at most 5 characters',
        });
        expect(run(schema, { name: 'Rose', quantity: 100, method: 'pickup' })).toEqual({ quantity: 'Must be at most 99' });
    });

    it('reports one message per field (the first problem)', () => {
        const username = z.object({ username: z.string().min(3, 'Too short').regex(/^[a-z]+$/, 'Letters only') });
        expect(run(username, { username: 'a!' })).toEqual({ username: 'Too short' });
    });

    it('passes valid input through, parsed', () => {
        const req = { body: { name: ' Rose ', quantity: '2', method: 'pickup' } };
        let called = false;
        validate({ body: schema })(req, {}, () => { called = true; });
        expect(called).toBe(true);
        expect(req.body).toEqual({ name: 'Rose', quantity: 2, method: 'pickup' });
    });
});
