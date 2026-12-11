import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { DEFAULT_ERROR_MESSAGE } from '@/lib/error-messages';
import { Button } from './Button';

export interface ErrorStateProps {
  readonly error?: unknown;
  readonly message?: string;
  readonly onRetry?: () => void;
  readonly className?: string;
}

export function ErrorState({ error, message, onRetry, className }: ErrorStateProps) {
  const apiError = error instanceof ApiError ? error : null;
  const displayMessage = message ?? apiError?.message ?? DEFAULT_ERROR_MESSAGE;
  const trackingId = apiError && apiError.status >= 500 ? apiError.trackingId : undefined;

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-kiln-red/25 bg-rose-50/60 px-6 py-8 text-center',
        className,
      )}
    >
      <p className="text-sm font-medium text-kiln-red">{displayMessage}</p>
      {trackingId && (
        <p className="mt-1.5 font-mono text-xs text-muted">Mã tra cứu: {trackingId}</p>
      )}
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            Thử lại
          </Button>
        </div>
      )}
    </div>
  );
}
