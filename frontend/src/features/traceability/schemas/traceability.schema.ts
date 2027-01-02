import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';
import { VN_TIME_ZONE } from '@/lib/formatters';

export const SUGGESTED_JOURNAL_STAGES = [
  'Chuẩn bị đất',
  'Tạo hình',
  'Phơi/sấy và sửa mộc',
  'Trang trí, tráng men',
  'Nung lò',
  'Kiểm tra thành phẩm',
] as const;

export interface BatchFormValues {
  name: string;
}

export const batchFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên lô sản xuất.')
    .max(200, 'Tên lô sản xuất tối đa 200 ký tự.'),
});

export const batchFormResolver: Resolver<BatchFormValues> = async (values) => {
  const parsed = batchFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }
  const errors: FieldErrors<BatchFormValues> = {};
  for (const issue of parsed.error.issues) {
    if (issue.path[0] === 'name' && !errors.name) {
      errors.name = { type: 'validation', message: issue.message };
    }
  }
  return { values: {}, errors };
};

export interface JournalEntryFormValues {
  stage: string;
  performed_at: string;
  notes: string;
}

const LOCAL_DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

export function toIsoUtcFromLocalDateTime(localValue: string): string | null {
  const trimmed = localValue.trim();
  const match = LOCAL_DATE_TIME_RE.exec(trimmed);
  if (!match) return null;
  const [, year, month, day, hour, minute, second = '00'] = match;
  const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  // Guard against calendar rollover such as 2026-02-31
  const roundTripped = toLocalDateTimeInputValue(date.toISOString());
  if (roundTripped !== `${year}-${month}-${day}T${hour}:${minute}`) return null;
  return date.toISOString();
}

const vnInputFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function toLocalDateTimeInputValue(isoUtc?: string | Date | null): string {
  const date = isoUtc ? (isoUtc instanceof Date ? isoUtc : new Date(isoUtc)) : new Date();
  if (Number.isNaN(date.getTime())) return '';

  const parts: Record<string, string> = {};
  for (const part of vnInputFormatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}`;
}

export const journalEntryFormSchema = z.object({
  stage: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên công đoạn sản xuất.')
    .max(200, 'Tên công đoạn tối đa 200 ký tự.'),
  performed_at: z
    .string()
    .trim()
    .refine(
      (value) => toIsoUtcFromLocalDateTime(value) !== null,
      'Vui lòng chọn thời điểm thực hiện hợp lệ.',
    ),
  notes: z
    .string()
    .trim()
    .max(10_000, 'Mô tả công đoạn tối đa 10.000 ký tự.'),
});

const JOURNAL_FIELDS = new Set<keyof JournalEntryFormValues>(['stage', 'performed_at', 'notes']);

export const journalEntryFormResolver: Resolver<JournalEntryFormValues> = async (values) => {
  const parsed = journalEntryFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }
  const errors: FieldErrors<JournalEntryFormValues> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && JOURNAL_FIELDS.has(field as keyof JournalEntryFormValues)) {
      const key = field as keyof JournalEntryFormValues;
      if (!errors[key]) {
        errors[key] = { type: 'validation', message: issue.message };
      }
    }
  }
  return { values: {}, errors };
};

export function buildPublicTracePath(qrToken: string): string {
  return `/traceability/${encodeURIComponent(qrToken.trim())}`;
}

export function buildPublicTraceFullUrl(qrToken: string, origin?: string): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  return `${baseOrigin.replace(/\/+$/, '')}${buildPublicTracePath(qrToken)}`;
}

export function toWorkshopPublicRoute(profileUrl: string | null | undefined): string | null {
  if (!profileUrl) return null;
  const match = /^(?:\/api\/v1)?\/workshops\/([1-9][0-9]{0,18})$/.exec(profileUrl.trim());
  if (!match?.[1]) return null;
  return `/workshops/${match[1]}`;
}
