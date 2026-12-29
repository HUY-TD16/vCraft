import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { cn } from '@/lib/cn';

export interface AuthSplitShellProps {
  readonly mode: 'login' | 'register' | 'password';
  readonly children: ReactNode;
}

const COLLAGE_CARDS = [
  { src: '/cards/card-01.webp', alt: 'Tam Đa Phúc Lộc Thọ Bát Tràng', className: 'h-48 sm:h-56' },
  { src: '/cards/card-02.webp', alt: 'Bàn ăn gốm mộc vẽ tay', className: 'h-60 sm:h-72' },
  { src: '/cards/card-03.webp', alt: 'Đĩa cảnh Thuận Buồm men lam', className: 'h-52 sm:h-64' },
  { src: '/cards/card-04.webp', alt: 'Bộ ba bình hút lộc Bát Tràng', className: 'h-64 sm:h-72' },
  { src: '/cards/card-05.webp', alt: 'Đồ thờ men rạn cổ', className: 'h-48 sm:h-56' },
  { src: '/cards/card-06.webp', alt: 'Trà cụ men ngọc Celadon', className: 'h-56 sm:h-64' },
] as const;

export function AuthSplitShell({ mode, children }: AuthSplitShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-navy-marble text-porcelain">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="grid h-full w-full grid-cols-2 gap-4 p-4 opacity-25 sm:grid-cols-3 lg:w-[68%] lg:gap-5 lg:p-6 lg:opacity-70">
          <div className="flex flex-col gap-4 pt-12 lg:gap-5">
            <img
              src={COLLAGE_CARDS[0].src}
              alt={COLLAGE_CARDS[0].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[0].className)}
            />
            <img
              src={COLLAGE_CARDS[3].src}
              alt={COLLAGE_CARDS[3].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[3].className)}
            />
          </div>
          <div className="flex flex-col gap-4 lg:gap-5">
            <img
              src={COLLAGE_CARDS[1].src}
              alt={COLLAGE_CARDS[1].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[1].className)}
            />
            <img
              src={COLLAGE_CARDS[4].src}
              alt={COLLAGE_CARDS[4].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[4].className)}
            />
          </div>
          <div className="hidden flex-col gap-4 pt-20 sm:flex lg:gap-5">
            <img
              src={COLLAGE_CARDS[2].src}
              alt={COLLAGE_CARDS[2].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[2].className)}
            />
            <img
              src={COLLAGE_CARDS[5].src}
              alt={COLLAGE_CARDS[5].alt}
              className={cn('w-full rounded-xl object-cover shadow-lg', COLLAGE_CARDS[5].className)}
            />
          </div>
        </div>

        <div className="absolute inset-0 bg-gradient-to-b from-navy-marble/90 via-navy-marble/35 to-navy-marble/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-marble/35 via-navy-marble/45 to-navy-marble" />
      </div>

      <SiteHeader dark />

      <main className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:justify-between lg:gap-12 lg:px-10">
        <div className="hidden max-w-md self-end pb-6 lg:block">
          <p className="font-mono text-xs font-medium tracking-widest text-gold-warm uppercase">
            Làng gốm Bát Tràng &bull; Truy xuất QR &amp; Mua sỉ
          </p>
          <p className="mt-2 font-serif text-3xl leading-snug text-porcelain">
            Gốm Bát Tràng rõ nguồn gốc, trọn niềm tin.
          </p>
        </div>

        <section className="w-full max-w-[440px] rounded-3xl bg-surface p-7 text-charcoal shadow-[0_28px_72px_rgba(0,0,0,0.45)] sm:p-9">
          {mode !== 'password' && (
            <div className="mb-7 flex rounded-full border border-terracotta/15 bg-porcelain p-1">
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
          )}

          {children}
        </section>
      </main>
    </div>
  );
}
