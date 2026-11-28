/**
 * Delivery schedule rules for the date picker. They mirror
 * backend/services/delivery.js (the server still validates every order):
 * no past dates, same-day only before the cutoff, no closed weekdays,
 * at most maxAdvanceDays ahead, and no slots that have already ended today.
 *
 * Dates are "YYYY-MM-DD" strings in the store's time zone.
 */

/** Today's date and minutes since midnight in the store's time zone. */
export function nowInTimezone(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export const addDays = (iso, days) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Earliest date an order placed now can be delivered or picked up. */
export function earliestDate(config, now = new Date()) {
  const today = nowInTimezone(config.timezone, now);
  let candidate = today.minutes < toMinutes(config.sameDayCutoff) ? today.date : addDays(today.date, 1);
  for (let i = 0; i < 7 && config.closedDays.includes(weekday(candidate)); i++) candidate = addDays(candidate, 1);
  return candidate;
}

export const latestDate = (config, now = new Date()) => addDays(earliestDate(config, now), config.maxAdvanceDays);

/** Why a date can't be chosen, or null if it can. */
export function dateProblem(iso, config, now = new Date()) {
  if (!iso) return 'Choose a date';
  if (iso < earliestDate(config, now)) return 'That date is no longer available';
  if (iso > latestDate(config, now)) return `Orders can be scheduled up to ${config.maxAdvanceDays} days ahead`;
  if (config.closedDays.includes(weekday(iso))) return 'We are closed on that day';
  return null;
}

/** Slots for a date; on today, slots that have already ended are unavailable. */
export function slotAvailability(iso, config, now = new Date()) {
  const today = nowInTimezone(config.timezone, now);
  return config.deliverySlots.map((slot) => ({
    slot,
    available: iso !== today.date || toMinutes(slot.split('-')[1]) > today.minutes,
  }));
}

// The calendar works with local Date objects for calendar days.
export const isoToLocalDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const localDateToIso = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
