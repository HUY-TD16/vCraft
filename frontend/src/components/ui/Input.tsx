import type {
  InputHTMLAttributes,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

function controlClass(hasError?: boolean, className?: string): string {
  return cn(
    'w-full min-h-[44px] rounded-lg border bg-surface px-3.5 py-2 text-sm text-charcoal placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-brand-50 disabled:opacity-70',
    hasError
      ? 'border-kiln-red focus:border-kiln-red focus:ring-kiln-red/20'
      : 'border-brand-300 focus:border-terracotta focus:ring-terracotta/20',
    className,
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly hasError?: boolean;
  readonly ref?: Ref<HTMLInputElement>;
}

export function Input({ hasError, className, ref, ...props }: InputProps) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={controlClass(hasError, className)}
      {...props}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly hasError?: boolean;
  readonly ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ hasError, className, ref, ...props }: TextareaProps) {
  return (
    <textarea
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn(controlClass(hasError, className), 'min-h-[96px] py-2.5')}
      {...props}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  readonly hasError?: boolean;
  readonly ref?: Ref<HTMLSelectElement>;
}

export function Select({ hasError, className, ref, children, ...props }: SelectProps) {
  return (
    <select
      ref={ref}
      aria-invalid={hasError || undefined}
      className={controlClass(hasError, className)}
      {...props}
    >
      {children}
    </select>
  );
}
