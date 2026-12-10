import { describe, expect, it } from 'vitest';
import { cn } from '../../src/lib/cn';
import {
  VN_TIME_ZONE,
  createIdempotencyKey,
  formatCountdown,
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
  it('formats integers and string amounts without losing precision on large strings', () => {
    expect(formatVnd(35000)).toBe('35.000 đ');
    expect(formatVnd(0)).toBe('0 đ');
    expect(formatVnd('175000000')).toBe('175.000.000 đ');
    // 18-digit integer vượt quá Number.MAX_SAFE_INTEGER (9007199254740991)
    expect(formatVnd('999999999999999999')).toBe('999.999.999.999.999.999 đ');
    expect(formatVnd('1234567.50')).toBe('1.234.567,5 đ');
    expect(formatVnd('1234567.00')).toBe('1.234.567 đ');
    expect(formatVnd('-50000', { includeSymbol: false })).toBe('-50.000');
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
  it('converts UTC timestamps to Asia/Ho_Chi_Minh (UTC+7) including day rollover', () => {
    expect(VN_TIME_ZONE).toBe('Asia/Ho_Chi_Minh');
    expect(formatDateTimeVN('2026-11-10T10:30:00.000Z')).toBe('17:30 10/11/2026');
    // 20:15 UTC ngày 10/11 -> 03:15 sáng ngày 11/11 ở Việt Nam
    expect(formatDateTimeVN('2026-11-10T20:15:00.000Z')).toBe('03:15 11/11/2026');
    expect(formatDateVN('2026-11-10T20:15:00.000Z')).toBe('11/11/2026');
    expect(formatDateTimeVN(null)).toBe('—');
    expect(formatDateVN('invalid-date')).toBe('—');
  });
});

describe('formatCountdown', () => {
  const now = new Date('2026-11-10T10:00:00.000Z');

  it('formats days, hours, minutes, sub-minute and expired states', () => {
    expect(formatCountdown('2026-11-12T14:30:00.000Z', now)).toMatchObject({
      expired: false,
      label: 'Còn 2 ngày 4 giờ',
    });
    expect(formatCountdown('2026-11-10T12:15:00.000Z', now)).toMatchObject({
      expired: false,
      label: 'Còn 2 giờ 15 phút',
    });
    expect(formatCountdown('2026-11-10T10:00:30.000Z', now)).toMatchObject({
      expired: false,
      label: 'Còn dưới 1 phút',
    });
    expect(formatCountdown('2026-11-10T09:59:00.000Z', now)).toMatchObject({
      expired: true,
      remainingMs: 0,
      label: 'Đã hết hạn',
    });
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
