import { Link, useLocation } from 'react-router';

export interface ComingSoonPageProps {
  readonly screenCode: string;
  readonly title: string;
  readonly owner: string;
}

export function ComingSoonPage({ screenCode, title, owner }: ComingSoonPageProps) {
  const { pathname } = useLocation();

  return (
    <section className="mx-auto max-w-2xl rounded-xl border border-brand-200 bg-surface p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-brand-100 px-2.5 py-1 font-mono text-xs font-medium text-charcoal">
          {screenCode}
        </span>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-terracotta">
          Phụ trách: {owner}
        </span>
      </div>
      <h1 className="mt-4 font-serif text-2xl font-semibold text-charcoal">{title}</h1>
      <p className="mt-2 font-mono text-xs text-muted">{pathname}</p>
      <p className="mt-3 text-sm text-muted">
        Màn hình này đang chờ triển khai theo kế hoạch phân chia module Frontend.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-lg border border-cobalt bg-surface px-4 py-2 text-sm font-medium text-cobalt hover:bg-brand-50"
        >
          Về Trang chủ
        </Link>
      </div>
    </section>
  );
}
