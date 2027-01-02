import { useState, type FormEvent } from 'react';
import { Menu, Search, User, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router';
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
  readonly isHash?: boolean;
}[] = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/#point-of-view', label: 'Giới thiệu', isHash: true },
  { to: '/map', label: 'Bản đồ' },
  { to: '/catalog', label: 'Sản phẩm' },
  { to: '/workshops', label: 'Xưởng gốm' },
  { to: '/community', label: 'Bảng tin' },
  { to: '/buyer/requests/new', label: 'Đặt hàng' },
];

export function SiteHeader({ compact = false, dark = false }: SiteHeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const closeMenu = () => setMenuOpen(false);

  const portalHref = user
    ? user.session_level === 'temp_password'
      ? '/account/password'
      : getDefaultRouteForRole(user.role)
    : '/login';

  const accountTitle = user
    ? `Vào cổng của ${user.display_name || user.username}`
    : 'Đăng nhập tài khoản';

  const navPillClass = ({ isActive }: { readonly isActive: boolean }) =>
    cn(
      'inline-flex items-center justify-center rounded-full px-[0.85rem] py-[0.46rem] text-[0.78rem] tracking-[0.01em] whitespace-nowrap transition-colors',
      isActive
        ? dark
          ? 'bg-terracotta-accent font-bold text-porcelain shadow-xs'
          : 'bg-terracotta font-bold text-porcelain shadow-xs'
        : dark
          ? 'font-medium text-porcelain/85 hover:bg-porcelain/10 hover:text-porcelain'
          : 'font-medium text-charcoal/85 hover:bg-terracotta/10 hover:text-charcoal',
    );

  const hashPillClass = cn(
    'inline-flex items-center justify-center rounded-full px-[0.85rem] py-[0.46rem] text-[0.78rem] font-medium tracking-[0.01em] whitespace-nowrap transition-colors',
    dark
      ? 'text-porcelain/85 hover:bg-porcelain/10 hover:text-porcelain'
      : 'text-charcoal/85 hover:bg-terracotta/10 hover:text-charcoal',
  );

  const navLinks = SITE_NAV_ITEMS.map((item) =>
    item.isHash ? (
      <Link key={item.to} to={item.to} onClick={closeMenu} className={hashPillClass}>
        {item.label}
      </Link>
    ) : (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={closeMenu}
        className={navPillClass}
      >
        {item.label}
      </NavLink>
    ),
  );

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    closeMenu();
    const trimmed = searchValue.trim();
    navigate(trimmed ? `/catalog?search=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  const searchFormClass = cn(
    'inline-flex h-[2.38rem] w-[11.8rem] items-center gap-[0.35rem] rounded-full border pr-[0.45rem] pl-[0.95rem] transition-colors',
    dark
      ? 'border-porcelain/25 bg-porcelain/8 text-porcelain focus-within:border-gold-warm/60'
      : 'border-terracotta/25 bg-surface text-charcoal focus-within:border-terracotta',
  );

  const searchInputClass = cn(
    'min-w-0 flex-1 bg-transparent text-[0.78rem] font-normal outline-none',
    dark ? 'text-porcelain placeholder:text-porcelain/65' : 'text-charcoal placeholder:text-muted',
  );

  const accountBtnClass = cn(
    'inline-flex h-[2.38rem] w-[2.38rem] shrink-0 items-center justify-center rounded-full border transition-colors',
    dark
      ? 'border-porcelain/25 bg-porcelain/10 text-porcelain hover:border-gold-warm hover:text-gold-warm'
      : 'border-terracotta/25 bg-surface text-charcoal hover:border-terracotta hover:text-terracotta',
  );

  return (
    <header className="sticky top-0 z-30 px-[clamp(1rem,3vw,2.2rem)] pt-[0.95rem]">
      <div
        className={cn(
          'mx-auto flex w-full max-w-[1380px] items-center justify-between gap-4 rounded-full border py-[0.5rem] pr-[0.7rem] pl-[2rem] backdrop-blur-[18px]',
          dark
            ? 'border-gold-warm/30 bg-navy-marble/80 shadow-[0_14px_36px_rgba(10,6,4,0.34)]'
            : 'border-terracotta/25 bg-porcelain/90 shadow-[0_12px_32px_rgba(43,38,35,0.1)]',
        )}
      >
        <Link
          to="/"
          className="inline-flex shrink-0 flex-col items-center gap-[0.12rem] leading-none transition-opacity hover:opacity-85"
          aria-label="vCraft — Gốm & Những điều an yên — Trang chủ"
        >
          <span
            className={cn(
              'font-brand text-[1.55rem] leading-[1.05] tracking-[0.01em]',
              dark ? 'text-gold-warm' : 'text-terracotta',
            )}
          >
            vCraft
          </span>
          <span
            className={cn(
              'text-[0.5rem] font-bold tracking-[0.14em] whitespace-nowrap uppercase',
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
            <nav
              aria-label="Điều hướng công khai"
              className="hidden items-center justify-center gap-[0.25rem] lg:flex"
            >
              {navLinks}
            </nav>

            <div className="hidden items-center gap-[0.5rem] lg:flex">
              <form
                role="search"
                aria-label="Tìm kiếm trên vCraft"
                onSubmit={handleSearchSubmit}
                className={searchFormClass}
              >
                <input
                  type="search"
                  placeholder="Tìm kiếm ..."
                  aria-label="Tìm kiếm ..."
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  className={searchInputClass}
                />
                <button
                  type="submit"
                  aria-label="Tìm kiếm"
                  className={cn(
                    'inline-flex h-[1.85rem] w-[1.85rem] shrink-0 items-center justify-center rounded-full transition-colors',
                    dark
                      ? 'text-porcelain/80 hover:bg-porcelain/15 hover:text-porcelain'
                      : 'text-muted hover:bg-terracotta/10 hover:text-terracotta',
                  )}
                >
                  <Search size={16} aria-hidden="true" />
                </button>
              </form>

              <Link
                to={portalHref}
                aria-label="Tài khoản"
                title={accountTitle}
                className={accountBtnClass}
              >
                <User size={17} aria-hidden="true" />
              </Link>
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <Link
                to={portalHref}
                aria-label="Tài khoản"
                title={accountTitle}
                className={accountBtnClass}
              >
                <User size={16} aria-hidden="true" />
              </Link>

              <button
                type="button"
                aria-label="Mở trình đơn"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={cn(
                  'inline-flex h-[2.38rem] w-[2.38rem] items-center justify-center rounded-full border',
                  dark
                    ? 'border-gold-warm/30 bg-porcelain/10 text-porcelain'
                    : 'border-terracotta/25 bg-surface text-charcoal',
                )}
              >
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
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
          <form
            role="search"
            aria-label="Tìm kiếm trên di động"
            onSubmit={handleSearchSubmit}
            className={cn(searchFormClass, 'mb-3 w-full')}
          >
            <input
              type="search"
              placeholder="Tìm kiếm ..."
              aria-label="Tìm kiếm ..."
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              className={cn(searchInputClass, 'w-full flex-1')}
            />
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full',
                dark ? 'text-porcelain/80' : 'text-muted',
              )}
            >
              <Search size={16} aria-hidden="true" />
            </button>
          </form>

          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {navLinks}
          </nav>

          <div
            className={cn(
              'mt-3 flex flex-col gap-2 border-t pt-3',
              dark ? 'border-porcelain/15' : 'border-brand-200',
            )}
          >
            {user ? (
              <>
                <Link
                  to={portalHref}
                  onClick={closeMenu}
                  className="flex min-h-[44px] items-center justify-center rounded-full bg-terracotta px-5 text-sm font-medium text-porcelain shadow-xs"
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
                    'flex min-h-[44px] items-center justify-center rounded-full border px-4 text-sm font-medium',
                    dark
                      ? 'border-gold-warm/35 bg-porcelain/10 text-porcelain'
                      : 'border-terracotta/35 bg-surface text-charcoal',
                  )}
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="flex min-h-[44px] items-center justify-center rounded-full bg-terracotta px-5 text-sm font-medium text-porcelain shadow-xs"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className={cn(
                    'flex min-h-[44px] items-center justify-center rounded-full border px-4 text-sm font-medium',
                    dark
                      ? 'border-gold-warm/35 bg-porcelain/10 text-porcelain'
                      : 'border-terracotta/35 bg-surface text-charcoal',
                  )}
                >
                  Đăng ký Buyer
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
