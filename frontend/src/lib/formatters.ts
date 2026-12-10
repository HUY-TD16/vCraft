export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const PLACEHOLDER = '—';
const DECIMAL_STRING_RE = /^([+-]?)(\d+)(?:\.(\d+))?$/;

const vnDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function toDateParts(
  input: string | Date | null | undefined,
): Record<string, string> | null {
  if (input === null || input === undefined || input === '') return null;
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;

  const parts: Record<string, string> = {};
  for (const part of vnDateTimeFormatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return parts;
}

export function formatVnd(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined) return PLACEHOLDER;

  const raw =
    typeof amount === 'number'
      ? Number.isFinite(amount)
        ? Object.is(amount, -0)
          ? '0'
          : String(amount)
        : ''
      : amount.trim();

  const match = DECIMAL_STRING_RE.exec(raw);
  if (!match) return PLACEHOLDER;

  const sign = match[1] === '-' ? '-' : '';
  const intDigits = match[2].replace(/^0+(?=\d)/, '');
  const fracDigits = match[3]?.replace(/0+$/, '') ?? '';
  const groupedInt = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const isZero = intDigits === '0' && fracDigits === '';

  return `${isZero ? '' : sign}${groupedInt}${fracDigits ? `,${fracDigits}` : ''} đ`;
}

export function formatDateTimeVN(
  isoUtc: string | Date | null | undefined,
): string {
  const parts = toDateParts(isoUtc);
  if (!parts) return PLACEHOLDER;
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return `${hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
}

export function formatDateVN(
  isoUtc: string | Date | null | undefined,
): string {
  const parts = toDateParts(isoUtc);
  if (!parts) return PLACEHOLDER;
  return `${parts.day}/${parts.month}/${parts.year}`;
}

export function createIdempotencyKey(): string {
  return globalThis.crypto.randomUUID();
}
