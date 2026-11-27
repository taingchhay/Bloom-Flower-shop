import { describe, it, expect } from 'vitest';
import { calculateTotals } from '../services/pricing.js';
import { earliestDeliveryDate, validateDeliverySchedule } from '../services/delivery.js';

const config = { shippingFee: 5.99, taxRate: 0.08, freeShippingThreshold: null };

describe('calculateTotals', () => {
    it('adds shipping and tax once, on the goods subtotal', () => {
        const t = calculateTotals([{ price: '29.99', quantity: 2 }, { price: 10, quantity: 1 }], { config });
        expect(t.subtotal).toBe(69.98);
        expect(t.shippingFee).toBe(5.99);
        expect(t.tax).toBe(5.6); // 69.98 × 0.08 = 5.5984 → 5.60
        expect(t.total).toBe(81.57);
        expect(t.lines.map((l) => l.lineTotal)).toEqual([59.98, 10]);
    });

    it('avoids floating-point drift', () => {
        const t = calculateTotals([{ price: 0.1, quantity: 3 }], { config: { ...config, shippingFee: 0, taxRate: 0 } });
        expect(t.total).toBe(0.3);
    });

    it('charges no shipping for pickup', () => {
        const t = calculateTotals([{ price: 20, quantity: 1 }], { config, fulfillmentMethod: 'pickup' });
        expect(t.shippingFee).toBe(0);
        expect(t.total).toBe(21.6);
    });

    it('applies the free-shipping threshold only when configured', () => {
        const withThreshold = { ...config, freeShippingThreshold: 50 };
        expect(calculateTotals([{ price: 50, quantity: 1 }], { config: withThreshold }).shippingFee).toBe(0);
        expect(calculateTotals([{ price: 49.99, quantity: 1 }], { config: withThreshold }).shippingFee).toBe(5.99);
        expect(calculateTotals([{ price: 500, quantity: 1 }], { config }).shippingFee).toBe(5.99);
    });

    it('returns zeros for an empty cart', () => {
        expect(calculateTotals([], { config })).toMatchObject({ subtotal: 0, shippingFee: 0, tax: 0, total: 0 });
    });
});

describe('delivery schedule', () => {
    const store = {
        timezone: 'Asia/Phnom_Penh', sameDayCutoff: '14:00', closedDays: [0],
        deliverySlots: ['09:00-12:00', '12:00-15:00', '15:00-18:00'], maxAdvanceDays: 30,
    };
    // 2026-11-26 is a Thursday. 03:00 UTC = 10:00 in Phnom Penh.
    const morning = new Date('2026-11-26T03:00:00Z');
    const afternoon = new Date('2026-11-26T08:00:00Z'); // 15:00 local

    it('allows same day before the cutoff, next day after it', () => {
        expect(earliestDeliveryDate(store, morning)).toBe('2026-11-26');
        expect(earliestDeliveryDate(store, afternoon)).toBe('2026-11-27');
    });

    it('skips closed days', () => {
        const saturdayEvening = new Date('2026-11-28T10:00:00Z'); // Sat 17:00 local → Sun closed → Mon
        expect(earliestDeliveryDate(store, saturdayEvening)).toBe('2026-11-30');
    });

    it('rejects past dates, closed days, unknown slots and passed slots', () => {
        expect(validateDeliverySchedule('2026-11-25', '09:00-12:00', store, morning)).toMatch(/no longer available/);
        expect(validateDeliverySchedule('2026-11-29', '09:00-12:00', store, morning)).toMatch(/closed/);
        expect(validateDeliverySchedule('2026-11-27', '07:00-08:00', store, morning)).toMatch(/time slot/);
        expect(validateDeliverySchedule('2026-11-26', '09:00-12:00', store, new Date('2026-11-26T05:30:00Z'))).toMatch(/passed/);
        expect(validateDeliverySchedule('2027-02-01', '09:00-12:00', store, morning)).toMatch(/up to 30 days/);
        expect(validateDeliverySchedule('2026-11-27', '12:00-15:00', store, morning)).toBeNull();
    });
});
