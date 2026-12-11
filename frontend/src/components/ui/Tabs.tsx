import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface TabsProps<T extends string> {
  readonly items: readonly TabItem<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly className?: string;
}

export function Tabs<T extends string>({ items, value, onChange, className }: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn('flex flex-wrap gap-1.5 border-b border-terracotta/15 pb-2', className)}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'min-h-[44px] rounded-full px-4 text-sm font-medium transition-colors',
              active
                ? 'bg-terracotta text-porcelain shadow-xs'
                : 'text-charcoal/80 hover:bg-terracotta/10 hover:text-charcoal',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
