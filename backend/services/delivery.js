/**
 * Delivery date rules, evaluated in the store's timezone:
 * - no past dates
 * - same-day only before the cutoff time (e.g. 14:00), otherwise next open day
 * - closed weekdays are not allowed
 * - at most maxAdvanceDays ahead
 */

import store from '../config/store.js';

/** Current date (YYYY-MM-DD) and minutes since midnight in the given timezone. */
export function nowInTimezone(timezone, now = new Date()) {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
            timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).formatToParts(now).map((p) => [p.type, p.value])
    );
    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
}

const addDays = (isoDate, days) => {
    const d = new Date(`${isoDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};

const weekday = (isoDate) => new Date(`${isoDate}T00:00:00Z`).getUTCDay();

const cutoffMinutes = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + (m || 0);
};

/** Earliest date an order placed now can be delivered/picked up. */
export function earliestDeliveryDate(config = store, now = new Date()) {
    const today = nowInTimezone(config.timezone, now);
    let candidate = today.minutes < cutoffMinutes(config.sameDayCutoff) ? today.date : addDays(today.date, 1);
    for (let i = 0; i < 7 && config.closedDays.includes(weekday(candidate)); i++) {
        candidate = addDays(candidate, 1);
    }
    return candidate;
}

/** Returns an error message, or null if the date/slot is acceptable. */
export function validateDeliverySchedule(date, slot, config = store, now = new Date()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Please choose a delivery date';
    if (!config.deliverySlots.includes(slot)) return 'Please choose a delivery time slot';

    const earliest = earliestDeliveryDate(config, now);
    if (date < earliest) return 'That date is no longer available. Please choose a later date.';
    if (date > addDays(earliest, config.maxAdvanceDays)) return `Orders can be scheduled up to ${config.maxAdvanceDays} days ahead`;
    if (config.closedDays.includes(weekday(date))) return 'We are closed on that day';

    // Same-day orders: hide slots that have already ended
    const today = nowInTimezone(config.timezone, now);
    if (date === today.date) {
        const slotEnd = cutoffMinutes(slot.split('-')[1]);
        if (slotEnd <= today.minutes) return 'That time slot has already passed';
    }
    return null;
}
