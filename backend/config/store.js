/**
 * Store settings — the single source of truth for money, delivery and
 * contact details. Every value can be overridden with an environment
 * variable so the owner can change them without touching code.
 *
 * The front end reads the public subset via GET /api/store/config and
 * only uses it for display; all money is computed on the server.
 */

import { resolvePorts } from './env.js';

const num = (value, fallback) => {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const nullableNum = (value) => (value === undefined || value === '' ? null : num(value, null));

const list = (value, fallback) =>
    value === undefined ? fallback : value.split(',').map((s) => s.trim()).filter(Boolean);

const env = process.env;

const store = {
    name: env.STORE_NAME || 'BloomShop',
    currency: env.STORE_CURRENCY || 'USD',
    locale: env.STORE_LOCALE || 'en-US',
    timezone: env.STORE_TIMEZONE || 'Asia/Phnom_Penh',

    // Money (owner must confirm these for their country)
    shippingFee: num(env.STORE_SHIPPING_FEE, 5.99),
    freeShippingThreshold: nullableNum(env.STORE_FREE_SHIPPING_THRESHOLD),
    taxRate: num(env.STORE_TAX_RATE, 0.08),

    // Inventory
    lowStockThreshold: num(env.STORE_LOW_STOCK_THRESHOLD, 5),

    // Contact (empty = hidden in the UI)
    contactEmail: env.STORE_CONTACT_EMAIL || '',
    phone: env.STORE_PHONE || '',
    address: env.STORE_ADDRESS || '',

    // Delivery
    pickupEnabled: env.STORE_PICKUP_ENABLED !== 'false',
    sameDayCutoff: env.STORE_SAME_DAY_CUTOFF || '14:00', // HH:mm, store timezone
    closedDays: list(env.STORE_CLOSED_DAYS, []).map(Number), // 0 = Sunday … 6 = Saturday
    deliverySlots: list(env.STORE_DELIVERY_SLOTS, ['09:00-12:00', '12:00-15:00', '15:00-18:00']),
    maxAdvanceDays: num(env.STORE_MAX_ADVANCE_DAYS, 30),
    cardMessageMaxLength: 200,

    // Private (never sent to the browser)
    notifyEmail: env.STORE_NOTIFY_EMAIL || '', // gets a "new order" email; empty = off
    frontendUrl: resolvePorts(env).frontendUrl, // for links in emails (default http://localhost:WEB_PORT)
    logoUrl: env.STORE_LOGO_URL || '', // optional logo in emails
};

const PRIVATE_KEYS = ['notifyEmail', 'frontendUrl', 'logoUrl'];

/** Fields that are safe to send to any visitor. */
export const publicStoreConfig = () =>
    Object.fromEntries(Object.entries(store).filter(([key]) => !PRIVATE_KEYS.includes(key)));

export default store;
