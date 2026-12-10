import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { getDefaultRouteForRole, useAuth } from '@/app/providers/AuthProvider';
import { cn } from '@/lib/cn';

export interface PublicLayoutProps {
  readonly compactHeader?: boolean;
}

const PUBLIC_NAV_ITEMS = [
  { to: '/map', label: 'Bản đồ làng nghề' },
  { to: '/workshops', label: 'Khám phá xưởng' },
  { to: '/catalog', label: 'Sản phẩm gốm' },
  { to: '/community', label: 'Tin tức' },
] as const;

const navLinkClass = ({ isActive }: { readonly isActive: boolean }) =>
  cn(
    'flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors',
    isActive ? 'bg-terracotta text-porcelain' : 'text-charcoal hover:bg-brand-100',
  );

export function PublicLayout({ compactHeader = false }: PublicLayoutProps) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const portalHref = user
    ? user.session_level === 'temp_password'
      ? '/account/password'
      : getDefaultRouteForRole(user.role)
    : '/login';

  const navLinks = PUBLIC_NAV_ITEMS.map((item) => (
    <NavLink key={item.to} to={item.to} onClick={closeMenu} className={navLinkClass}>
      {item.label}
    </NavLink>
  ));

  const authActions = user ? (
    <>
      <Link
        to={portalHref}
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-lg bg-terracotta px-4 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
      >
        {user.display_name || user.username}
      </Link>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          void logout();
        }}
        className="flex min-h-[44px] items-center justify-center rounded-lg border border-cobalt px-3 text-sm font-medium text-cobalt hover:bg-brand-50"
      >
        Đăng xuất
      </button>
    </>
  ) : (
    <>
      <Link
        to="/register"
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-lg border border-cobalt px-4 text-sm font-medium text-cobalt hover:bg-brand-50"
      >
        Đăng ký Buyer
      </Link>
      <Link
        to="/login"
        onClick={closeMenu}
        className="flex min-h-[44px] items-center justify-center rounded-lg bg-terracotta px-4 text-sm font-medium text-porcelain hover:bg-terracotta-hover"
      >
        Đăng nhập
      </Link>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-porcelain text-charcoal">
      <header className="sticky top-0 z-30 border-b border-brand-200 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="font-brand text-2xl text-terracotta" aria-label="vCraft — Trang chủ">
            vCraft
          </Link>

          {compactHeader ? (
            <span className="text-right text-xs font-medium text-muted sm:text-sm">
              Làng nghề gốm Bát Tràng &bull; Truy xuất nguồn gốc
            </span>
          ) : (
            <>
              <nav aria-label="Điều hướng công khai" className="hidden items-center gap-1 md:flex">
                {navLinks}
              </nav>
              <div className="hidden items-center gap-2 md:flex">{authActions}</div>
              <button
                type="button"
                aria-label="Mở trình đơn"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-brand-200 text-charcoal md:hidden"
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          )}
        </div>

        {!compactHeader && menuOpen && (
          <div className="border-t border-brand-200 bg-surface px-4 py-3 md:hidden">
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
              {navLinks}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-brand-200 pt-3">
              {authActions}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-brand-200 bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-5 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
          <span className="font-medium text-charcoal">vCraft &mdash; Làng gốm Bát Tràng</span>
          <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-4">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-terracotta">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
