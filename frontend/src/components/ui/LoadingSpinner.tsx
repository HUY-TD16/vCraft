import { cn } from '@/lib/cn';

export interface LoadingSpinnerProps {
  readonly label?: string;
  readonly className?: string;
}

export function LoadingSpinner({
  label = 'Đang tải dữ liệu...',
  className,
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center gap-3 py-10 text-sm text-muted', className)}
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-terracotta/25 border-t-terracotta"
      />
      <span>{label}</span>
    </div>
  );
}
