import { Layers, Megaphone, ShieldCheck, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { NewsPostStatus, NewsPostType } from '../types/news.types';

const BASE_BADGE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap';

export interface NewsPostTypeMeta {
  readonly label: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly badgeClass: string;
  readonly accentBarClass: string;
  readonly dotClass: string;
}

export const NEWS_POST_TYPE_META: Record<NewsPostType, NewsPostTypeMeta> = {
  material: {
    label: 'Nguyên liệu & vật tư',
    description: 'Nguồn đất sét, men gốm và vật tư sản xuất',
    icon: Layers,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
    accentBarClass: 'bg-ochre',
    dotClass: 'bg-ochre',
  },
  power_schedule: {
    label: 'Lịch điện & hạ tầng',
    description: 'Lịch cấp điện, bảo trì lưới điện và hạ tầng làng nghề',
    icon: Zap,
    badgeClass: 'border-sky-200 bg-sky-50 text-cobalt',
    accentBarClass: 'bg-cobalt',
    dotClass: 'bg-cobalt',
  },
  support_policy: {
    label: 'Chính sách hỗ trợ',
    description: 'Chương trình hỗ trợ kỹ thuật, vốn và chuyển đổi xanh',
    icon: ShieldCheck,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-celadon',
    accentBarClass: 'bg-celadon',
    dotClass: 'bg-celadon',
  },
  announcement: {
    label: 'Thông báo chung',
    description: 'Sự kiện, hội chợ và thông báo từ Ban quản lý',
    icon: Megaphone,
    badgeClass: 'border-terracotta/25 bg-brand-50 text-terracotta',
    accentBarClass: 'bg-terracotta',
    dotClass: 'bg-terracotta',
  },
};

export const NEWS_POST_TYPE_LABELS: Record<NewsPostType, string> = {
  material: NEWS_POST_TYPE_META.material.label,
  power_schedule: NEWS_POST_TYPE_META.power_schedule.label,
  support_policy: NEWS_POST_TYPE_META.support_policy.label,
  announcement: NEWS_POST_TYPE_META.announcement.label,
};

export function NewsPostTypeBadge({
  postType,
  className,
}: {
  readonly postType: NewsPostType;
  readonly className?: string;
}) {
  const meta = NEWS_POST_TYPE_META[postType];
  const Icon = meta.icon;

  return (
    <span className={cn(BASE_BADGE_CLASS, meta.badgeClass, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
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
  const isPublished = status === 'published';
  return (
    <span
      className={cn(
        BASE_BADGE_CLASS,
        isPublished
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-stone-200 bg-stone-100 text-stone-700',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          isPublished ? 'bg-emerald-600' : 'bg-stone-400',
        )}
      />
      <span>{isPublished ? 'Đã công bố' : 'Bản nháp'}</span>
    </span>
  );
}
