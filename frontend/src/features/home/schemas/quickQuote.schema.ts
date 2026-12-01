import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';
import type { CeramicDiscipline } from '../types/home.types';

export type QuickQuoteVariant = 'compact' | 'modal';

export const CERAMIC_DISCIPLINE_VALUES = [
  'Ấm, chén và cốc',
  'Bát, đĩa và khay',
  'Bình, lọ và đồ trang trí',
  'Đồ thờ bằng gốm',
  'Chậu gốm & Tham quan',
] as const satisfies readonly CeramicDiscipline[];

export interface QuickQuoteFormValues {
  name: string;
  email: string;
  discipline: CeramicDiscipline;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getQuickQuoteSummaryError(variant: QuickQuoteVariant): string {
  return variant === 'modal'
    ? 'Vui lòng nhập đầy đủ tên đơn vị, email hợp lệ và quy cách lô gốm.'
    : 'Vui lòng nhập email hợp lệ và mô tả quy cách cần báo giá.';
}

export function createQuickQuoteSchema(variant: QuickQuoteVariant) {
  return z.object({
    name:
      variant === 'modal'
        ? z.string().trim().min(1, 'Vui lòng nhập họ tên hoặc đơn vị mua sỉ.')
        : z.string().trim(),
    email: z.string().trim().regex(EMAIL_PATTERN, 'Vui lòng nhập email hợp lệ.'),
    discipline: z.enum(CERAMIC_DISCIPLINE_VALUES),
    message: z.string().trim().min(1, 'Vui lòng nhập quy cách sản phẩm cần báo giá.'),
  });
}

export function parseQuickQuoteValues(
  variant: QuickQuoteVariant,
  values: QuickQuoteFormValues
) {
  return createQuickQuoteSchema(variant).safeParse(values);
}

/**
 * Resolver react-hook-form tích hợp trực tiếp Zod 4 mà không cần phụ thuộc ngoài.
 */
export function createQuickQuoteResolver(
  variant: QuickQuoteVariant
): Resolver<QuickQuoteFormValues> {
  const schema = createQuickQuoteSchema(variant);

  return async (values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) {
      return { values: parsed.data, errors: {} };
    }

    const errors: FieldErrors<QuickQuoteFormValues> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        (field === 'name' ||
          field === 'email' ||
          field === 'discipline' ||
          field === 'message') &&
        !errors[field]
      ) {
        errors[field] = {
          type: 'validation',
          message: issue.message,
        };
      }
    }

    return { values: {}, errors };
  };
}
