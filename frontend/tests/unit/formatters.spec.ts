import { describe, expect, it } from 'vitest';
import { cn } from '../../src/lib/cn';
import {
  VN_TIME_ZONE,
  createIdempotencyKey,
  formatDateTimeVN,
  formatDateVN,
  formatVnd,
} from '../../src/lib/formatters';

describe('cn', () => {
  it('merges conditional and conflicting Tailwind classes', () => {
    expect(cn('px-4 py-2', false && 'hidden', 'px-6')).toBe('py-2 px-6');
  });
});

describe('formatVnd', () => {
  it('formats numbers and large or decimal strings without precision loss', () => {
    expect(formatVnd(35000)).toBe('35.000 đ');
    expect(formatVnd(0)).toBe('0 đ');
    expect(formatVnd('175000000')).toBe('175.000.000 đ');
    expect(formatVnd('999999999999999999')).toBe('999.999.999.999.999.999 đ');
    expect(formatVnd('1234567.50')).toBe('1.234.567,5 đ');
    expect(formatVnd('1234567.00')).toBe('1.234.567 đ');
    expect(formatVnd('-50000')).toBe('-50.000 đ');
  });

  it('returns placeholder for null, empty or invalid values', () => {
    expect(formatVnd(null)).toBe('—');
    expect(formatVnd(undefined)).toBe('—');
    expect(formatVnd('')).toBe('—');
    expect(formatVnd('abc')).toBe('—');
    expect(formatVnd(Number.NaN)).toBe('—');
  });
});

describe('formatDateTimeVN & formatDateVN', () => {
  it('converts UTC timestamps to Asia/Ho_Chi_Minh including day rollover', () => {
    expect(VN_TIME_ZONE).toBe('Asia/Ho_Chi_Minh');
    expect(formatDateTimeVN('2026-11-10T10:30:00.000Z')).toBe('17:30 10/11/2026');
    expect(formatDateTimeVN('2026-11-10T20:15:00.000Z')).toBe('03:15 11/11/2026');
    expect(formatDateVN('2026-11-10T20:15:00.000Z')).toBe('11/11/2026');
    expect(formatDateTimeVN(null)).toBe('—');
    expect(formatDateVN('invalid-date')).toBe('—');
  });
});

describe('createIdempotencyKey', () => {
  it('generates valid unique UUID v4 strings', () => {
    const uuidV4Re =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const first = createIdempotencyKey();
    const second = createIdempotencyKey();
    expect(first).toMatch(uuidV4Re);
    expect(second).toMatch(uuidV4Re);
    expect(first).not.toBe(second);
  });
});
