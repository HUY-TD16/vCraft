import { cn } from '@/lib/cn';
import type { ProductStatus } from '../types/product.types';

const STATUS_SPECS: Record<ProductStatus, { readonly label: string; readonly className: string }> =
  {
    draft: {
      label: 'Nháp',
      className: 'border-stone-300 bg-stone-100 text-stone-700',
    },
    published: {
      label: 'Đã công bố',
      className: 'border-emerald-200 bg-emerald-50 font-medium text-emerald-800',
    },
    hidden: {
      label: 'Đã ẩn',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
    },
  };

export function ProductStatusBadge({
  status,
  className,
}: {
  readonly status: ProductStatus;
  readonly className?: string;
}) {
  const spec = STATUS_SPECS[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs leading-5 whitespace-nowrap',
        spec.className,
        className,
      )}
    >
      {spec.label}
    </span>
  );
}
