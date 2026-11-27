const DEFAULT_CURRENCY = 'USD';
const DEFAULT_LOCALE = 'en-US';

const moneyFormatters = new Map();

/** Format an amount (number or decimal string from the API) as currency. */
export function formatMoney(amount, currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE) {
  const key = `${locale}|${currency}`;
  if (!moneyFormatters.has(key)) {
    moneyFormatters.set(key, new Intl.NumberFormat(locale, { style: 'currency', currency }));
  }
  const value = Number(amount);
  return moneyFormatters.get(key).format(Number.isFinite(value) ? value : 0);
}

// Timestamps are shown in the store's time zone (set from store config), not the visitor's
let displayTimeZone;
export const setDisplayTimeZone = (timeZone) => { displayTimeZone = timeZone || undefined; };

export function formatDate(value, options = { dateStyle: 'medium' }, locale = DEFAULT_LOCALE) {
  if (!value) return '';
  const isDateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  // DATEONLY values are calendar days: format them in UTC so they never shift a day
  const date = isDateOnly ? new Date(`${value}T00:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: isDateOnly ? 'UTC' : displayTimeZone }).format(date);
}

export const formatDateTime = (value) => formatDate(value, { dateStyle: 'medium', timeStyle: 'short' });

/** "09:00-12:00" → "9:00 – 12:00" */
export const formatSlot = (slot) => (slot ? slot.replace(/^0/, '').replace('-0', '-').replace('-', ' – ') : '');

export const formatPercent = (value) => (value === null || value === undefined ? '—' : `${value > 0 ? '+' : ''}${value}%`);

export const pluralize = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

export const orderNumber = (id) => `#${String(id).padStart(5, '0')}`;

/** One-line address from an address or address snapshot. */
export const formatAddress = (a) =>
  [a.street, a.commune, a.city, a.province, a.postalCode, a.country].filter(Boolean).join(', ');
