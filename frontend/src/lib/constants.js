/** Brand name — the one place it is defined in the front end (store config can override). */
export const BRAND_NAME = 'BloomShop';

export const CATEGORY_LABELS = {
  roses: 'Roses',
  sunflowers: 'Sunflowers',
  lilies: 'Lilies',
  tulips: 'Tulips',
  orchids: 'Orchids',
  mixed: 'Mixed',
};

export const OCCASION_LABELS = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  sympathy: 'Sympathy',
  congratulations: 'Congratulations',
  love: 'Love & romance',
  'thank-you': 'Thank you',
  'get-well': 'Get well',
};

/** Florist workflow, in order (cancelled is separate). */
export const ORDER_FLOW = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];

export const orderStatusLabel = (status, fulfillmentMethod = 'delivery') => ({
  placed: 'Placed',
  confirmed: 'Payment confirmed',
  preparing: 'Preparing',
  out_for_delivery: fulfillmentMethod === 'pickup' ? 'Ready for pickup' : 'Out for delivery',
  delivered: fulfillmentMethod === 'pickup' ? 'Picked up' : 'Delivered',
  cancelled: 'Cancelled',
}[status] || status);

export const PAYMENT_STATUS_LABELS = {
  pending: 'Awaiting verification',
  completed: 'Paid',
  failed: 'Failed',
};

/** One colour map for statuses, shared by customer and admin screens. */
export const STATUS_TONES = {
  placed: 'warning',
  confirmed: 'info',
  preparing: 'info',
  out_for_delivery: 'brand',
  delivered: 'success',
  cancelled: 'danger',
  pending: 'warning',
  completed: 'success',
  failed: 'danger',
};
