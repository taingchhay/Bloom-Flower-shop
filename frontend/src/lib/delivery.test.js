import { describe, it, expect } from 'vitest';
import { dateProblem, earliestDate, latestDate, slotAvailability } from './delivery';

const config = {
  timezone: 'Asia/Phnom_Penh',
  sameDayCutoff: '14:00',
  closedDays: [0], // Sunday
  deliverySlots: ['09:00-12:00', '12:00-15:00', '15:00-18:00'],
  maxAdvanceDays: 30,
};

// 2026-11-26 is a Thursday. Phnom Penh is UTC+7.
const thursdayMorning = new Date('2026-11-26T03:00:00Z'); // 10:00 local
const thursdayAfterCutoff = new Date('2026-11-26T08:00:00Z'); // 15:00 local
const saturdayEvening = new Date('2026-11-28T11:00:00Z'); // 18:00 local

describe('delivery date rules', () => {
  it('allows today before the cutoff and blocks it after', () => {
    expect(earliestDate(config, thursdayMorning)).toBe('2026-11-26');
    expect(dateProblem('2026-11-26', config, thursdayMorning)).toBeNull();
    expect(earliestDate(config, thursdayAfterCutoff)).toBe('2026-11-27');
    expect(dateProblem('2026-11-26', config, thursdayAfterCutoff)).toMatch(/no longer available/);
  });

  it('blocks closed days and skips them for the earliest date', () => {
    expect(dateProblem('2026-11-29', config, thursdayMorning)).toMatch(/closed/);
    expect(earliestDate(config, saturdayEvening)).toBe('2026-11-30'); // Sunday closed → Monday
  });

  it('blocks past dates and dates beyond the booking window', () => {
    expect(dateProblem('2026-11-20', config, thursdayMorning)).toMatch(/no longer available/);
    expect(latestDate(config, thursdayMorning)).toBe('2026-12-26');
    expect(dateProblem('2026-12-27', config, thursdayMorning)).toMatch(/up to 30 days/);
    expect(dateProblem('', config, thursdayMorning)).toBe('Choose a date');
  });

  it('greys out slots that have already ended today, but not on other days', () => {
    const noon = new Date('2026-11-26T05:30:00Z'); // 12:30 local
    expect(slotAvailability('2026-11-26', config, noon)).toEqual([
      { slot: '09:00-12:00', available: false },
      { slot: '12:00-15:00', available: true },
      { slot: '15:00-18:00', available: true },
    ]);
    expect(slotAvailability('2026-11-27', config, noon).every((s) => s.available)).toBe(true);
  });
});
