import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';

export interface CategoryFormValues {
  name: string;
  is_active: boolean;
}

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên phân loại.')
    .max(100, 'Tên phân loại tối đa 100 ký tự.'),
  is_active: z.boolean(),
});

export const categoryFormResolver: Resolver<CategoryFormValues> = async (values) => {
  const parsed = categoryFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }

  const errors: FieldErrors<CategoryFormValues> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === 'name' || field === 'is_active') && !errors[field]) {
      errors[field] = { type: 'validation', message: issue.message };
    }
  }
  return { values: {}, errors };
};
