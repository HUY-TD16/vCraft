import { useState, type ReactNode } from 'react';
import { ExternalLink, LogOut, KeyRound, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { cn } from '@/lib/cn';

const PUBLIC_QUICK_LINKS: readonly { readonly to: string; readonly label: string }[] = [
  { to: '/', label: 'Trang chủ' },
  { to: '/#point-of-view', label: 'Giới thiệu' },
  { to: '/map', label: 'Bản đồ' },
  { to: '/catalog', label: 'Sản phẩm' },
  { to: '/workshops', label: 'Xưởng gốm' },
  { to: '/community', label: 'Bảng tin' },
  { to: '/buyer/requests/new', label: 'Đặt hàng' },
];

export interface PortalNavItem {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}

export interface PortalShellProps {
  readonly portalTitle: string;
  readonly navItems: readonly PortalNavItem[];
  readonly banner?: ReactNode;
}

const portalNavLinkClass = ({ isActive }: { readonly isActive: boolean }) =>
  cn(
    'flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
    isActive
      ? 'bg-terracotta text-porcelain shadow-xs'
      : 'text-charcoal/85 hover:bg-terracotta/10 hover:text-charcoal',
  );

export function PortalShell({ portalTitle, navItems, banner }: PortalShellProps) {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <nav aria-label={portalTitle} className="flex flex-col gap-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setDrawerOpen(false)}
            className={portalNavLinkClass}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6 flex flex-col gap-1 border-t border-brand-200 pt-4">
        <Link
          to="/community"
          onClick={() => setDrawerOpen(false)}
          className="flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium text-charcoal/85 hover:bg-terracotta/10 hover:text-charcoal"
        >
          <ExternalLink size={16} aria-hidden="true" />
          <span>Xem bảng tin công khai</span>
        </Link>
        <NavLink
          to="/account/password"
          onClick={() => setDrawerOpen(false)}
          className={portalNavLinkClass}
        >
          <KeyRound size={16} aria-hidden="true" />
          <span>Đổi mật khẩu</span>
        </NavLink>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            void logout();
          }}
          className="flex min-h-[44px] items-center gap-2 rounded-full px-4 text-left text-sm font-medium text-kiln-red hover:bg-rose-50"
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-porcelain text-charcoal">
      <header className="sticky top-0 z-30 border-b border-terracotta/20 bg-surface/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Mở thanh điều hướng"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((prev) => !prev)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-terracotta/25 text-charcoal lg:hidden"
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Link to="/" className="font-brand text-2xl text-terracotta">
              vCraft
            </Link>
            <span className="hidden border-l border-brand-200 pl-3 text-sm font-medium text-muted sm:inline">
              {portalTitle}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <nav
              aria-label="Chuyển nhanh trang công khai"
              className="hidden items-center gap-1 md:flex"
            >
              {PUBLIC_QUICK_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-[44px] items-center rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-terracotta/10 hover:text-charcoal"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="border-l border-brand-200 pl-4 text-sm font-medium text-charcoal">
              {user?.display_name || user?.username}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-terracotta/15 bg-surface/80 p-4 lg:block">
          {sidebarContent}
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-charcoal/40"
              onClick={() => setDrawerOpen(false)}
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface p-4 shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-brand-200 pb-3">
                <span className="text-sm font-semibold text-charcoal">{portalTitle}</span>
                <button
                  type="button"
                  aria-label="Đóng thanh điều hướng"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:text-charcoal"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
            </aside>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {banner && <div className="mb-5">{banner}</div>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
