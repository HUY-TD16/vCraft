import { cn } from '@/lib/cn';

export type QuoteRequestStatus =
  | 'draft_request'
  | 'sent_to_artisans'
  | 'artisans_bidding'
  | 'buyer_accepted'
  | 'in_production'
  | 'delivered'
  | 'cancelled';

export type AllocationStatus = 'not_started' | 'in_production' | 'handed_over';

export type QuoteBadgeStatus = 'active' | 'accepted' | 'withdrawn' | 'expired' | 'rejected';

interface BadgeSpec {
  readonly label: string;
  readonly className: string;
}

const BASE_BADGE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs leading-5 whitespace-nowrap';

const QUOTE_REQUEST_SPECS: Record<QuoteRequestStatus, BadgeSpec> = {
  draft_request: {
    label: 'Nháp yêu cầu',
    className: 'border-stone-300 bg-stone-100 text-stone-700',
  },
  sent_to_artisans: {
    label: 'Đã gửi đến các hộ',
    className: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  artisans_bidding: {
    label: 'Các hộ đang chào giá',
    className: 'border-amber-300 bg-amber-50 font-semibold text-amber-800',
  },
  buyer_accepted: {
    label: 'Khách đã chấp nhận',
    className: 'border-purple-200 bg-purple-50 font-semibold text-purple-800',
  },
  in_production: {
    label: 'Đang sản xuất',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  delivered: {
    label: 'Đã xác nhận nhận đủ',
    className: 'border-emerald-200 bg-emerald-50 font-bold text-emerald-800',
  },
  cancelled: {
    label: 'Đã hủy yêu cầu',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

const ALLOCATION_SPECS: Record<AllocationStatus, BadgeSpec> = {
  not_started: {
    label: 'Chưa bắt đầu',
    className: 'border-purple-200 bg-purple-50 text-purple-700',
  },
  in_production: {
    label: 'Đang sản xuất',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  handed_over: {
    label: 'Đã ghi nhận bàn giao',
    className: 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-700',
  },
};

const QUOTE_SPECS: Record<QuoteBadgeStatus, BadgeSpec> = {
  active: {
    label: 'Đang mở',
    className: 'border-amber-300 bg-surface text-amber-800',
  },
  accepted: {
    label: 'Đã được chọn',
    className: 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-800',
  },
  withdrawn: {
    label: 'Đã rút báo giá',
    className: 'border-orange-200 bg-orange-50 text-orange-700',
  },
  expired: {
    label: 'Đã hết hạn chấp nhận',
    className: 'border-stone-200 bg-stone-50 text-stone-400 line-through',
  },
  rejected: {
    label: 'Không được chọn',
    className: 'border-stone-200 bg-stone-100 text-stone-500',
  },
};

export function QuoteRequestBadge({
  status,
  biddingClosed,
  className,
}: {
  readonly status: QuoteRequestStatus;
  readonly biddingClosed?: boolean;
  readonly className?: string;
}) {
  const spec = QUOTE_REQUEST_SPECS[status];
  const subLabel =
    status === 'artisans_bidding' && biddingClosed !== undefined
      ? biddingClosed
        ? ' • Đã đóng nhận giá'
        : ' • Đang nhận giá'
      : '';

  return (
    <span className={cn(BASE_BADGE_CLASS, spec.className, className)}>
      {spec.label}
      {subLabel}
    </span>
  );
}

export function AllocationBadge({
  status,
  className,
}: {
  readonly status: AllocationStatus;
  readonly className?: string;
}) {
  const spec = ALLOCATION_SPECS[status];
  return <span className={cn(BASE_BADGE_CLASS, spec.className, className)}>{spec.label}</span>;
}

export function QuoteBadge({
  status,
  className,
}: {
  readonly status: QuoteBadgeStatus;
  readonly className?: string;
}) {
  const spec = QUOTE_SPECS[status];
  return <span className={cn(BASE_BADGE_CLASS, spec.className, className)}>{spec.label}</span>;
}

export function WorkshopVisitorBadge({
  acceptingVisitors,
  className,
}: {
  readonly acceptingVisitors: boolean;
  readonly className?: string;
}) {
  return (
    <span
      className={cn(
        BASE_BADGE_CLASS,
        acceptingVisitors
          ? 'border-emerald-200 bg-emerald-50 font-medium text-emerald-900'
          : 'border-stone-200 bg-stone-100 text-stone-600',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-2 w-2 rounded-full',
          acceptingVisitors ? 'bg-emerald-500 ring-2 ring-emerald-200' : 'bg-stone-400',
        )}
      />
      {acceptingVisitors ? 'Đang mở cửa đón khách' : 'Tạm đóng cửa'}
    </span>
  );
}
