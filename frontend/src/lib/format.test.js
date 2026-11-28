import { describe, it, expect, afterEach } from 'vitest';
import { formatDate, formatDateTime, formatMoney, formatPercent, setDisplayTimeZone } from './format';

describe('formatMoney', () => {
  it('formats numbers and API decimal strings with cents', () => {
    expect(formatMoney(46.37)).toBe('$46.37');
    expect(formatMoney('109.67')).toBe('$109.67');
    expect(formatMoney(5)).toBe('$5.00');
    expect(formatMoney(1234.5)).toBe('$1,234.50');
  });

  it('never shows NaN for bad input', () => {
    expect(formatMoney(undefined)).toBe('$0.00');
    expect(formatMoney('abc')).toBe('$0.00');
  });

  it('uses the store currency and locale', () => {
    expect(formatMoney(12.5, 'EUR', 'de-DE')).toBe('12,50 €');
  });
});

describe('formatDate', () => {
  afterEach(() => setDisplayTimeZone(undefined));

  it('keeps calendar days (DATEONLY) from shifting', () => {
    expect(formatDate('2026-11-28', { dateStyle: 'medium' })).toBe('Nov 28, 2026');
  });

  it('shows timestamps in the store time zone', () => {
    setDisplayTimeZone('Asia/Phnom_Penh');
    // 18:30 UTC is 01:30 the next day in Phnom Penh (UTC+7)
    expect(formatDateTime('2026-11-25T18:30:00Z')).toBe('Nov 26, 2026, 1:30 AM');
  });

  it('returns empty for missing values', () => {
    expect(formatDate(null)).toBe('');
  });
});

describe('formatPercent', () => {
  it('shows a dash when there is no comparison', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(12.5)).toBe('+12.5%');
    expect(formatPercent(-3)).toBe('-3%');
  });
});
