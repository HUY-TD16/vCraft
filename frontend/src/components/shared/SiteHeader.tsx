import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { getDefaultRouteForRole, useAuth } from '@/app/providers/AuthProvider';
import { cn } from '@/lib/cn';

export interface SiteHeaderProps {
  readonly compact?: boolean;
  readonly dark?: boolean;
}

const SITE_NAV_ITEMS: readonly {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}[] = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/map', label: 'Bản đồ làng nghề' },
  { to: '/workshops', label: 'Khám phá xưởng' },
  { to: '/catalog', label: 'Sản phẩm gốm' },
  { to: '/community', label: 'Tin tức' },
];

export function SiteHeader({ compact = false, dark = false }: SiteHeaderProps) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const portalHref = user
    ? user.session_level === 'temp_password'
      ? '/account/password'
      : getDefaultRouteForRole(user.role)
    : '/login';

  const navPillClass = ({ isActive }: { readonly isActive: boolean }) =>
    cn(
      'flex min-h-[44px] items-center rounded-full px-4 text-sm font-medium transition-colors',
      isActive
        ? dark
          ? 'bg-terracotta-accent text-porcelain shadow-xs'
          : 'bg-terracotta text-porcelain shadow-xs'
        : dark
          ? 'text-porcelain/80 hover:bg-porcelain/10 hover:text-porcelain'
          : 'text-charcoal/80 hover:bg-terracotta/10 hover:text-charcoal',
    );

  const navLinks = SITE_NAV_ITEMS.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      onClick={closeMenu}
      className={navPillClass}
    >
      {item.label}
    </NavLink>
  ));

  const primaryActionClass = dark
    ? 'bg-terracotta-accent text-porcelain hover:bg-terracotta'
    : 'bg-terracotta text-porcelain hover:bg-terracotta-hover';

  const secondaryActionClass = dark
    ? 'border border-gold-warm/35 bg-porcelain/10 text-porcelain hover:bg-porcelain/20'
    : 'border border-terracotta/35 bg-surface text-charcoal hover:bg-terracotta/10';

  const authActions = user ? (
    <>
      <Link
        to={portalHref}
        onClick={closeMenu}
        className={cn(
          'flex min-h-[44px] items-center justify-center rounded-full px-5 text-sm font-medium shadow-xs',
          primaryActionClass,
        )}
      >
        {user.display_name || user.username}
      </Link>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          void logout();
        }}
        className={cn(
          'flex min-h-[44px] items-center justify-center rounded-full px-4 text-sm font-medium',
          secondaryActionClass,
        )}
      >
        Đăng xuất
      </button>
    </>
  ) : (
    <>
      <Link
        to="/register"
        onClick={closeMenu}
        className={cn(
          'flex min-h-[44px] items-center justify-center rounded-full px-4 text-sm font-medium',
          secondaryActionClass,
        )}
      >
        Đăng ký Buyer
      </Link>
      <Link
        to="/login"
        onClick={closeMenu}
        className={cn(
          'flex min-h-[44px] items-center justify-center rounded-full px-5 text-sm font-medium shadow-xs',
          primaryActionClass,
        )}
      >
        Đăng nhập
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6">
      <div
        className={cn(
          'mx-auto flex max-w-[1380px] items-center justify-between gap-4 rounded-full border px-5 py-2 backdrop-blur-md',
          dark
            ? 'border-gold-warm/30 bg-navy-marble/80 shadow-[0_14px_36px_rgba(10,6,4,0.34)]'
            : 'border-terracotta/25 bg-porcelain/90 shadow-[0_12px_32px_rgba(43,38,35,0.1)]',
        )}
      >
        <Link
          to="/"
          className="inline-flex shrink-0 flex-col items-center leading-none transition-opacity hover:opacity-85"
          aria-label="vCraft — Gốm & Những điều an yên — Trang chủ"
        >
          <span className={cn('font-brand text-2xl', dark ? 'text-gold-warm' : 'text-terracotta')}>
            vCraft
          </span>
          <span
            className={cn(
              'mt-0.5 text-[9px] font-bold tracking-[0.14em] uppercase',
              dark ? 'text-porcelain/75' : 'text-muted',
            )}
          >
            Gốm &amp; Những điều an yên
          </span>
        </Link>

        {compact ? (
          <span
            className={cn(
              'text-right text-xs font-medium sm:text-sm',
              dark ? 'text-porcelain/75' : 'text-muted',
            )}
          >
            Làng nghề gốm Bát Tràng &bull; Truy xuất nguồn gốc
          </span>
        ) : (
          <>
            <nav aria-label="Điều hướng công khai" className="hidden items-center gap-1 lg:flex">
              {navLinks}
            </nav>
            <div className="hidden items-center gap-2 lg:flex">{authActions}</div>
            <button
              type="button"
              aria-label="Mở trình đơn"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={cn(
                'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border lg:hidden',
                dark
                  ? 'border-gold-warm/30 bg-porcelain/10 text-porcelain'
                  : 'border-terracotta/25 bg-surface text-charcoal',
              )}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </>
        )}
      </div>

      {!compact && menuOpen && (
        <div
          className={cn(
            'mx-auto mt-2 max-w-[1380px] rounded-2xl border p-4 shadow-lg backdrop-blur-md lg:hidden',
            dark
              ? 'border-gold-warm/25 bg-navy-marble/95 text-porcelain'
              : 'border-terracotta/20 bg-surface/95 text-charcoal',
          )}
        >
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {navLinks}
          </nav>
          <div
            className={cn(
              'mt-3 flex flex-col gap-2 border-t pt-3',
              dark ? 'border-porcelain/15' : 'border-brand-200',
            )}
          >
            {authActions}
          </div>
        </div>
      )}
    </header>
  );
}
