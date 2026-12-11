import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly isLoading?: boolean;
  readonly loadingLabel?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-terracotta text-porcelain shadow-sm hover:bg-terracotta-hover',
  secondary: 'border border-cobalt bg-surface text-cobalt hover:bg-blue-50',
  destructive: 'border border-kiln-red bg-surface text-kiln-red hover:bg-rose-50',
  ghost: 'bg-transparent text-charcoal hover:bg-brand-100',
};

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingLabel = 'Đang xử lý giao dịch...',
  type = 'button',
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {isLoading ? loadingLabel : children}
    </button>
  );
}
