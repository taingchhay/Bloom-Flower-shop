import { dateProblem, slotAvailability } from './delivery';

/**
 * Checkout step validation (pure, so it can be unit-tested).
 * Returns { field: message } — empty when the step is valid.
 * The server validates everything again when the order is placed.
 */
export function validateDeliveryStep(form, config, now = new Date()) {
  const errors = {};
  if (form.fulfillmentMethod !== 'pickup' && !form.shippingAddressId) errors.shippingAddressId = 'Choose a delivery address';
  const problem = dateProblem(form.deliveryDate, config, now);
  if (problem) errors.deliveryDate = problem;
  if (!form.deliverySlot) errors.deliverySlot = 'Choose a time slot';
  else if (!problem && !slotAvailability(form.deliveryDate, config, now).find((s) => s.slot === form.deliverySlot)?.available) {
    errors.deliverySlot = 'That time slot has already passed. Choose a later one.';
  }
  return errors;
}

export function validateReviewStep(form, config) {
  const errors = {};
  if ((form.cardMessage || '').length > config.cardMessageMaxLength) {
    errors.cardMessage = `Card messages can be up to ${config.cardMessageMaxLength} characters`;
  }
  return errors;
}
