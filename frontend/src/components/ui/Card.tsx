import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-2xl border border-terracotta/15 bg-surface p-5 shadow-xs', className)}
      {...props}
    />
  );
}
