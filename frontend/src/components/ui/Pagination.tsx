import { cn } from '@/lib/cn';

export interface PaginationProps {
  readonly page: number;
  readonly totalPages: number;
  readonly totalRecords?: number;
  readonly onPageChange: (nextPage: number) => void;
  readonly className?: string;
}

export function Pagination({
  page,
  totalPages,
  totalRecords,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Phân trang"
      className={cn(
        'mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted',
        className,
      )}
    >
      <span>
        Trang <strong className="text-charcoal">{page}</strong> / {totalPages}
        {totalRecords !== undefined ? ` (${totalRecords} mục)` : ''}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-[44px] rounded-lg border border-brand-300 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Trước
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-[44px] rounded-lg border border-brand-300 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Sau
        </button>
      </div>
    </nav>
  );
}
