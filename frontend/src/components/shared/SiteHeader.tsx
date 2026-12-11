import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { getDefaultRouteForRole, useAuth } from '@/app/providers/AuthProvider';
import { cn } from '@/lib/cn';

export interface SiteHeaderProps {
  readonly compact?: boolean;
}

const SITE_NAV_ITEMS = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/map', label: 'Bản đồ làng nghề' },
  { to: '/workshops', label: 'Khám phá xưởng' },
  { to: '/catalog', label: 'Sản phẩm gốm' },
  { to: '/community', label: 'Tin tức' },
] as const;

const navPillClass = ({ isActive }: { readonly isActive: boolean }) =>
  cn(
    'flex min-h-[44px] items-center rounded-full px-4 text-sm font-medium transition-colors',
    isActive
      ? 'bg-terracotta text-porcelain shadow-xs'
      : 'text-charcoal/80 hover:bg-terracotta/10 hover:text-charcoal',
  );

export function SiteHeader({ compact = false }: SiteHeaderProps) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const portalHref = user
    ? user.session_level === 'temp_password'
      ? '/account/password'
      : getDefaultRouteForRole(user.role)
    : '/login';

  const navLinks = SITE_NAV_ITEMS.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={'end' in item ? item.end : undefined}
      onClick={closeMenu}
      className={navPillClass}
    >
      {item.label}
    </NavLink>
  ));

  const authActions = user ? (
    <>
      <Link
        to={portalHref}
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-full bg-terracotta px-5 text-sm font-medium text-porcelain shadow-xs hover:bg-terracotta-hover"
      >
        {user.display_name || user.username}
      </Link>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          void logout();
        }}
        className="flex min-h-[44px] items-center justify-center rounded-full border border-cobalt/40 bg-surface px-4 text-sm font-medium text-cobalt hover:bg-brand-50"
      >
        Đăng xuất
      </button>
    </>
  ) : (
    <>
      <Link
        to="/register"
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-full border border-terracotta/35 bg-surface px-4 text-sm font-medium text-charcoal hover:bg-terracotta/10"
      >
        Đăng ký Buyer
      </Link>
      <Link
        to="/login"
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-full bg-terracotta px-5 text-sm font-medium text-porcelain shadow-xs hover:bg-terracotta-hover"
      >
        Đăng nhập
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 rounded-full border border-terracotta/25 bg-porcelain/90 px-5 py-2 shadow-[0_12px_32px_rgba(43,38,35,0.1)] backdrop-blur-md">
        <Link
          to="/"
          className="inline-flex shrink-0 flex-col items-center leading-none transition-opacity hover:opacity-85"
          aria-label="vCraft — Gốm & Những điều an yên — Trang chủ"
        >
          <span className="font-brand text-2xl text-terracotta">vCraft</span>
          <span className="mt-0.5 text-[9px] font-bold tracking-[0.14em] text-muted uppercase">
            Gốm &amp; Những điều an yên
          </span>
        </Link>

        {compact ? (
          <span className="text-right text-xs font-medium text-muted sm:text-sm">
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
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-terracotta/25 bg-surface text-charcoal lg:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </>
        )}
      </div>

      {!compact && menuOpen && (
        <div className="mx-auto mt-2 max-w-[1380px] rounded-2xl border border-terracotta/20 bg-surface/95 p-4 shadow-lg backdrop-blur-md lg:hidden">
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {navLinks}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-brand-200 pt-3">
            {authActions}
          </div>
        </div>
      )}
    </header>
  );
}
