import type { ReactNode } from 'react';
import type { FieldError } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export interface FormFieldProps {
  readonly label: string;
  readonly htmlFor?: string;
  readonly required?: boolean;
  readonly hint?: string;
  readonly error?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function findFieldError(
  errors: readonly FieldError[] | undefined,
  fieldName: string,
): string | undefined {
  if (!errors || errors.length === 0) return undefined;
  const pointer = fieldName.startsWith('/') ? fieldName : `/${fieldName}`;
  return errors.find((item) => item.field === pointer || item.field === fieldName)?.message;
}

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-charcoal">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-kiln-red">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-kiln-red">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}
