import { cn } from '@/lib/cn';
import type { NewsPostStatus, NewsPostType } from '../types/news.types';

const BASE_BADGE_CLASS =
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap';

export const NEWS_POST_TYPE_LABELS: Record<NewsPostType, string> = {
  material: 'Nguyên liệu & vật tư',
  power_schedule: 'Lịch điện & hạ tầng',
  support_policy: 'Chính sách hỗ trợ',
  announcement: 'Thông báo chung',
};

const NEWS_POST_TYPE_STYLES: Record<NewsPostType, string> = {
  material: 'border-amber-200 bg-amber-50 text-amber-800',
  power_schedule: 'border-sky-200 bg-sky-50 text-sky-800',
  support_policy: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  announcement: 'border-terracotta/25 bg-terracotta/10 text-terracotta',
};

export function NewsPostTypeBadge({
  postType,
  className,
}: {
  readonly postType: NewsPostType;
  readonly className?: string;
}) {
  return (
    <span className={cn(BASE_BADGE_CLASS, NEWS_POST_TYPE_STYLES[postType], className)}>
      {NEWS_POST_TYPE_LABELS[postType]}
    </span>
  );
}

export function NewsPostStatusBadge({
  status,
  className,
}: {
  readonly status: NewsPostStatus;
  readonly className?: string;
}) {
  return (
    <span
      className={cn(
        BASE_BADGE_CLASS,
        status === 'published'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-stone-200 bg-stone-100 text-stone-600',
        className,
      )}
    >
      {status === 'published' ? 'Đã công bố' : 'Bản nháp'}
    </span>
  );
}
