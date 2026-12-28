import type { ReactNode } from 'react';
import { QrCode, ShieldCheck, Store } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export interface AuthSplitShellProps {
  readonly mode: 'login' | 'register';
  readonly eyebrow: string;
  readonly heading: string;
  readonly subheading: string;
  readonly artworkSrc: string;
  readonly artworkAlt: string;
  readonly artworkCaption: string;
  readonly children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: QrCode,
    title: 'Truy xuất nguồn gốc QR',
    detail: 'Minh bạch nhật ký công đoạn từ đất mộc đến khi ra lò.',
  },
  {
    icon: Store,
    title: 'Kết nối trực tiếp xưởng Bát Tràng',
    detail: 'Nhận báo giá sỉ rõ đơn giá, số lượng và hạn bàn giao.',
  },
  {
    icon: ShieldCheck,
    title: 'Phiên làm việc an toàn',
    detail: 'Xác thực cookie bảo mật và phân quyền chặt theo vai trò.',
  },
] as const;

export function AuthSplitShell({
  mode,
  eyebrow,
  heading,
  subheading,
  artworkSrc,
  artworkAlt,
  artworkCaption,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="mx-auto max-w-6xl py-4 sm:py-8">
      <div className="grid overflow-hidden rounded-3xl border border-terracotta/20 bg-surface shadow-[0_24px_64px_rgba(43,38,35,0.1)] lg:grid-cols-12">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-marble p-8 text-porcelain lg:col-span-5 lg:flex xl:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-terracotta-accent/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-celadon/20 blur-3xl"
          />

          <div className="relative z-10">
            <span className="inline-flex items-center rounded-full border border-gold-warm/30 bg-porcelain/10 px-3 py-1 font-mono text-[11px] font-medium tracking-widest text-gold-warm uppercase">
              {eyebrow}
            </span>
            <h2 className="mt-5 font-serif text-3xl leading-snug font-semibold text-porcelain">
              {heading}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-porcelain/75">{subheading}</p>
          </div>

          <figure className="relative z-10 my-7 overflow-hidden rounded-2xl border border-gold-warm/20 bg-kiln-dark/50">
            <img
              src={artworkSrc}
              alt={artworkAlt}
              className="h-52 w-full object-cover opacity-90 transition-transform duration-500 hover:scale-[1.03]"
            />
            <figcaption className="border-t border-porcelain/10 bg-kiln-dark/70 px-4 py-2.5 font-mono text-[11px] tracking-wide text-porcelain/80">
              {artworkCaption}
            </figcaption>
          </figure>

          <ul className="relative z-10 flex flex-col gap-3.5">
            {HIGHLIGHTS.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold-warm/25 bg-porcelain/10 text-gold-warm">
                  <Icon size={15} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-porcelain">{title}</p>
                  <p className="text-xs text-porcelain/65">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <section className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7 xl:p-12">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-7 flex rounded-full border border-terracotta/20 bg-porcelain p-1">
              <Link
                to="/login"
                className={cn(
                  'flex min-h-[44px] flex-1 items-center justify-center rounded-full text-sm font-medium transition-colors',
                  mode === 'login'
                    ? 'bg-terracotta text-porcelain shadow-xs'
                    : 'text-charcoal/75 hover:text-charcoal',
                )}
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className={cn(
                  'flex min-h-[44px] flex-1 items-center justify-center rounded-full text-sm font-medium transition-colors',
                  mode === 'register'
                    ? 'bg-terracotta text-porcelain shadow-xs'
                    : 'text-charcoal/75 hover:text-charcoal',
                )}
              >
                Đăng ký Buyer
              </Link>
            </div>

            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
