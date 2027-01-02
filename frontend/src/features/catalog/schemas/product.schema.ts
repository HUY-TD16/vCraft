import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';

const POSITIVE_ID_RE = /^[1-9][0-9]{0,18}$/;
const POSITIVE_INT_RE = /^[1-9][0-9]{0,14}$/;
export const PRODUCT_MAX_PRICE = 999_999_999_999_999;

export interface ProductFormValues {
  name: string;
  category_id: string;
  batch_id: string;
  price: string;
  description: string;
}

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên sản phẩm.')
    .max(300, 'Tên sản phẩm tối đa 300 ký tự.'),
  category_id: z
    .string()
    .trim()
    .regex(POSITIVE_ID_RE, 'Vui lòng chọn phân loại sản phẩm.'),
  batch_id: z
    .string()
    .trim()
    .regex(POSITIVE_ID_RE, 'Vui lòng chọn lô sản xuất của xưởng.'),
  price: z
    .string()
    .trim()
    .refine(
      (value) => POSITIVE_INT_RE.test(value) && Number(value) <= PRODUCT_MAX_PRICE,
      'Giá tham khảo phải là số nguyên dương (VND).',
    ),
  description: z
    .string()
    .trim()
    .max(10_000, 'Mô tả sản phẩm tối đa 10.000 ký tự.'),
});

const FORM_FIELDS = new Set<keyof ProductFormValues>([
  'name',
  'category_id',
  'batch_id',
  'price',
  'description',
]);

export const productFormResolver: Resolver<ProductFormValues> = async (values) => {
  const parsed = productFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }

  const errors: FieldErrors<ProductFormValues> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && FORM_FIELDS.has(field as keyof ProductFormValues)) {
      const key = field as keyof ProductFormValues;
      if (!errors[key]) {
        errors[key] = { type: 'validation', message: issue.message };
      }
    }
  }
  return { values: {}, errors };
};

export function extractQrTokenFromTraceUrl(traceUrl: string | null | undefined): string | null {
  if (!traceUrl) return null;
  const trimmed = traceUrl.trim();
  const match = /\/trace\/([^/?#]+)$/.exec(trimmed);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
