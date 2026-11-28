import { describe, it, expect } from 'vitest';
import { validateDeliveryStep, validateReviewStep } from './checkout';

const config = {
  timezone: 'Asia/Phnom_Penh',
  sameDayCutoff: '14:00',
  closedDays: [0],
  deliverySlots: ['09:00-12:00', '12:00-15:00', '15:00-18:00'],
  maxAdvanceDays: 30,
  cardMessageMaxLength: 200,
};
const now = new Date('2026-11-26T03:00:00Z'); // Thursday 10:00 in Phnom Penh

const valid = { fulfillmentMethod: 'delivery', shippingAddressId: 7, deliveryDate: '2026-11-27', deliverySlot: '12:00-15:00' };

describe('checkout delivery step', () => {
  it('passes a complete delivery', () => {
    expect(validateDeliveryStep(valid, config, now)).toEqual({});
  });

  it('needs an address for delivery but not for pickup', () => {
    expect(validateDeliveryStep({ ...valid, shippingAddressId: null }, config, now)).toEqual({ shippingAddressId: 'Choose a delivery address' });
    expect(validateDeliveryStep({ ...valid, fulfillmentMethod: 'pickup', shippingAddressId: null }, config, now)).toEqual({});
  });

  it('needs a valid date and a slot', () => {
    expect(validateDeliveryStep({ ...valid, deliveryDate: '', deliverySlot: '' }, config, now))
      .toEqual({ deliveryDate: 'Choose a date', deliverySlot: 'Choose a time slot' });
    expect(validateDeliveryStep({ ...valid, deliveryDate: '2026-11-29' }, config, now).deliveryDate).toMatch(/closed/);
  });

  it('rejects a slot that already ended today', () => {
    const afternoon = new Date('2026-11-26T05:30:00Z'); // 12:30
    expect(validateDeliveryStep({ ...valid, deliveryDate: '2026-11-26', deliverySlot: '09:00-12:00' }, config, afternoon).deliverySlot)
      .toMatch(/already passed/);
  });
});

describe('checkout review step', () => {
  it('limits the card message length', () => {
    expect(validateReviewStep({ cardMessage: 'x'.repeat(200) }, config)).toEqual({});
    expect(validateReviewStep({ cardMessage: 'x'.repeat(201) }, config).cardMessage).toMatch(/up to 200/);
    expect(validateReviewStep({}, config)).toEqual({});
  });
});
