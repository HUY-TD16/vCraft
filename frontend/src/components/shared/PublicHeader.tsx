import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NAV_COMING_SOON_PAGES } from '@/features/home/data/content';

export interface PublicHeaderProps {
  readonly isDrawerOpen: boolean;
  readonly onDrawerOpenChange: (open: boolean) => void;
  readonly toastMessage: string | null;
  readonly onShowToast: (pageTitle: string) => void;
  readonly onDismissToast: () => void;
  readonly onNavigateHome: (href: string) => void;
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7.5" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

function AccountIcon({ size }: { readonly size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8.2" r="4" />
      <path d="M4.8 19.6c1.5-3.3 4.3-4.9 7.2-4.9s5.7 1.6 7.2 4.9" />
    </svg>
  );
}

export function PublicHeader({
  isDrawerOpen,
  onDrawerOpenChange,
  toastMessage,
  onShowToast,
  onDismissToast,
  onNavigateHome,
}: PublicHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (!isDrawerOpen) return;
      if (headerRef.current && e.target instanceof Node && !headerRef.current.contains(e.target)) {
        onDrawerOpenChange(false);
      }
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, [isDrawerOpen, onDrawerOpenChange]);

  const handleComingSoon = (title: string) => {
    onDrawerOpenChange(false);
    onShowToast(title);
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onDrawerOpenChange(false);
    onShowToast('Tìm kiếm');
  };

  return (
    <header
      ref={headerRef}
      className="site-header"
      id="site-header"
    >
      <div className="header-shell">
        <a
          href="#the-practice"
          className="brand-lockup"
          data-nav-link
          aria-label="vCraft — Gốm & Những điều an yên — Trang chủ"
          onClick={(e) => {
            e.preventDefault();
            onDrawerOpenChange(false);
            onNavigateHome('#the-practice');
          }}
        >
          <span className="brand-script">vCraft</span>
          <span className="brand-tagline">GỐM &amp; NHỮNG ĐIỀU AN YÊN</span>
        </a>

        <nav className="site-nav" aria-label="Điều hướng chính">
          <a
            href="#the-practice"
            className="nav-pill is-active"
            data-nav-link
            aria-current="page"
            onClick={(e) => {
              e.preventDefault();
              onDrawerOpenChange(false);
              onNavigateHome('#the-practice');
            }}
          >
            <span>Trang chủ</span>
          </a>
          {NAV_COMING_SOON_PAGES.map((label) => (
            <button
              key={label}
              type="button"
              className="nav-pill"
              data-coming-soon={label}
              onClick={() => handleComingSoon(label)}
            >
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-tools">
          <form className="header-search" role="search" aria-label="Tìm kiếm trên vCraft" onSubmit={handleSearchSubmit}>
            <input
              type="search"
              className="header-search-input"
              placeholder="Tìm kiếm ..."
              aria-label="Tìm kiếm ..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
            />
            <button type="submit" className="header-search-btn" aria-label="Tìm kiếm">
              <SearchIcon />
            </button>
          </form>

          <button
            type="button"
            className="header-account-btn"
            data-coming-soon="Tài khoản"
            aria-label="Tài khoản"
            onClick={() => handleComingSoon('Tài khoản')}
          >
            <AccountIcon size={17} />
          </button>
        </div>

        <div className="mobile-header-actions">
          <button
            type="button"
            className="header-account-btn"
            data-coming-soon="Tài khoản"
            aria-label="Tài khoản"
            onClick={() => handleComingSoon('Tài khoản')}
          >
            <AccountIcon size={16} />
          </button>

          <button
            type="button"
            className="mobile-menu-toggle"
            id="mobile-menu-toggle"
            aria-expanded={isDrawerOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Mở trình đơn điều hướng"
            onClick={(e) => {
              e.stopPropagation();
              onDrawerOpenChange(!isDrawerOpen);
            }}
          >
            <span>Menu</span>
            <span className="mobile-menu-icon" aria-hidden="true">
              &#9776;
            </span>
          </button>
        </div>
      </div>

      <div id="mobile-nav-drawer" className="mobile-nav-drawer" hidden={!isDrawerOpen}>
        <form
          className="header-search header-search--mobile"
          role="search"
          aria-label="Tìm kiếm trên di động"
          onSubmit={handleSearchSubmit}
        >
          <input
            type="search"
            className="header-search-input"
            placeholder="Tìm kiếm ..."
            aria-label="Tìm kiếm ..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
          />
          <button type="submit" className="header-search-btn" aria-label="Tìm kiếm">
            <SearchIcon />
          </button>
        </form>

        <a
          href="#the-practice"
          className="mobile-nav-item is-active"
          data-nav-link
          aria-current="page"
          onClick={(e) => {
            e.preventDefault();
            onDrawerOpenChange(false);
            onNavigateHome('#the-practice');
          }}
        >
          <span>Trang chủ</span>
          <span className="mobile-nav-badge mobile-nav-badge--live">Đang xem</span>
        </a>

        {NAV_COMING_SOON_PAGES.map((label) => (
          <button
            key={label}
            type="button"
            className="mobile-nav-item"
            data-coming-soon={label}
            onClick={() => handleComingSoon(label)}
          >
            <span>{label}</span>
            <span className="mobile-nav-badge">Chưa xây dựng</span>
          </button>
        ))}
      </div>

      <div
        id="nav-status-toast"
        className="nav-status-toast"
        role="status"
        aria-live="polite"
        hidden={!toastMessage}
      >
        <span className="nav-toast-dot" aria-hidden="true" />
        <span id="nav-toast-text">{toastMessage ?? ''}</span>
        <button
          type="button"
          className="nav-toast-close"
          id="nav-toast-close"
          aria-label="Đóng thông báo"
          onClick={onDismissToast}
        >
          &times;
        </button>
      </div>
    </header>
  );
}
