export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const PLACEHOLDER = '—';
const DECIMAL_STRING_RE = /^([+-]?)(\d+)(?:\.(\d+))?$/;

const dateTimePartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const datePartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function extractParts(
  formatter: Intl.DateTimeFormat,
  date: Date,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      result[part.type] = part.value;
    }
  }
  return result;
}

function toValidDate(input: string | Date | null | undefined): Date | null {
  if (input === null || input === undefined || input === '') return null;
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

export interface FormatVndOptions {
  readonly includeSymbol?: boolean;
}

/**
 * Định dạng tiền tệ VND.
 * Với đầu vào là `string` (như `total_amount`, `line_total` theo hợp đồng API),
 * xử lý trực tiếp trên chuỗi để không mất độ chính xác khi số lớn hoặc có phần thập phân.
 */
export function formatVnd(
  amount: number | string | null | undefined,
  options: FormatVndOptions = {},
): string {
  const { includeSymbol = true } = options;

  if (amount === null || amount === undefined) return PLACEHOLDER;

  let raw: string;
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) return PLACEHOLDER;
    raw = Object.is(amount, -0) ? '0' : String(amount);
  } else {
    raw = amount.trim();
    if (!raw) return PLACEHOLDER;
  }

  const match = DECIMAL_STRING_RE.exec(raw);
  if (!match) return PLACEHOLDER;

  const sign = match[1] === '-' ? '-' : '';
  const intDigits = match[2].replace(/^0+(?=\d)/, '');
  const fracDigits = match[3]?.replace(/0+$/, '') ?? '';

  const groupedInt = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const isZero = intDigits === '0' && fracDigits === '';
  const formattedNumber = `${isZero ? '' : sign}${groupedInt}${fracDigits ? `,${fracDigits}` : ''}`;

  return includeSymbol ? `${formattedNumber} đ` : formattedNumber;
}

/**
 * Chuyển timestamp UTC sang định dạng `HH:mm dd/MM/yyyy` theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
 */
export function formatDateTimeVN(
  isoUtc: string | Date | null | undefined,
): string {
  const date = toValidDate(isoUtc);
  if (!date) return PLACEHOLDER;

  const parts = extractParts(dateTimePartsFormatter, date);
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return `${hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
}

/**
 * Chuyển timestamp UTC sang định dạng `dd/MM/yyyy` theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
 */
export function formatDateVN(
  isoUtc: string | Date | null | undefined,
): string {
  const date = toValidDate(isoUtc);
  if (!date) return PLACEHOLDER;

  const parts = extractParts(datePartsFormatter, date);
  return `${parts.day}/${parts.month}/${parts.year}`;
}

export interface CountdownResult {
  readonly expired: boolean;
  readonly remainingMs: number;
  readonly label: string;
}

/**
 * Tính thời gian đếm ngược tới mốc thời hạn (dùng cho `biddingDeadline`, `acceptedUntil`, `decisionDeadline`).
 */
export function formatCountdown(
  targetIsoUtc: string | Date | null | undefined,
  now: Date = new Date(),
): CountdownResult {
  const target = toValidDate(targetIsoUtc);
  if (!target) {
    return { expired: true, remainingMs: 0, label: PLACEHOLDER };
  }

  const remainingMs = target.getTime() - now.getTime();
  if (remainingMs <= 0) {
    return { expired: true, remainingMs: 0, label: 'Đã hết hạn' };
  }

  const totalMinutes = Math.floor(remainingMs / 60_000);
  if (totalMinutes < 1) {
    return { expired: false, remainingMs, label: 'Còn dưới 1 phút' };
  }

  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return {
      expired: false,
      remainingMs,
      label: `Còn ${days} ngày ${hours} giờ`,
    };
  }
  if (hours > 0) {
    return {
      expired: false,
      remainingMs,
      label: `Còn ${hours} giờ ${minutes} phút`,
    };
  }
  return {
    expired: false,
    remainingMs,
    label: `Còn ${minutes} phút`,
  };
}

/**
 * Tạo UUID v4 dùng làm `X-Idempotency-Key` cho các thao tác mutation trading.
 */
export function createIdempotencyKey(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }

  // Fallback RFC 4122 v4 cho môi trường không có crypto.randomUUID
  const bytes = new Uint8Array(16);
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
