import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly render: (row: T) => ReactNode;
  readonly className?: string;
}

export interface TableProps<T> {
  readonly columns: readonly TableColumn<T>[];
  readonly data: readonly T[];
  readonly rowKey: (row: T) => string;
  readonly className?: string;
}

export function Table<T>({ columns, data, rowKey, className }: TableProps<T>) {
  return (
    <div
      className={cn(
        'overflow-x-auto rounded-2xl border border-terracotta/15 bg-surface shadow-xs',
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-brand-200 bg-porcelain text-xs font-semibold tracking-wide text-muted uppercase">
            {columns.map((col) => (
              <th key={col.key} scope="col" className={cn('px-4 py-3 whitespace-nowrap', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-100">
          {data.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-brand-50/50">
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 text-charcoal', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
