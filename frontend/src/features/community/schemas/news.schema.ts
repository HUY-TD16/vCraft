import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';
import { NEWS_POST_TYPES, type NewsPostType } from '../types/news.types';

export interface NewsFormValues {
  title: string;
  post_type: NewsPostType;
  content: string;
}

export const newsFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tiêu đề bài viết.')
    .max(300, 'Tiêu đề tối đa 300 ký tự.'),
  post_type: z.enum(NEWS_POST_TYPES, { message: 'Vui lòng chọn loại bài viết.' }),
  content: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập nội dung bài viết.')
    .max(50000, 'Nội dung tối đa 50.000 ký tự.'),
});

export const newsFormResolver: Resolver<NewsFormValues> = async (values) => {
  const parsed = newsFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }

  const errors: FieldErrors<NewsFormValues> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === 'title' || field === 'post_type' || field === 'content') && !errors[field]) {
      errors[field] = { type: 'validation', message: issue.message };
    }
  }
  return { values: {}, errors };
};
