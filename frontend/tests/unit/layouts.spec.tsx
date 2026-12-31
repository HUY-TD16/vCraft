import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AdminLayout } from '../../src/app/layouts/AdminLayout';
import { ArtisanLayout } from '../../src/app/layouts/ArtisanLayout';
import { BuyerLayout } from '../../src/app/layouts/BuyerLayout';
import { PublicLayout } from '../../src/app/layouts/PublicLayout';
import {
  AuthContext,
  type AuthContextValue,
  type AuthUser,
} from '../../src/app/providers/AuthProvider';
import { ComingSoonPage } from '../../src/components/shared/ComingSoonPage';
import { PageHeader } from '../../src/components/shared/PageHeader';

function makeAuth(user: AuthUser | null): AuthContextValue {
  return {
    user,
    isLoading: false,
    refreshSession: vi.fn().mockResolvedValue(user),
    setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
    clearSession: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
}

const artisanUser: AuthUser = {
  id: '201',
  username: 'artisan_demo',
  display_name: 'Xưởng Gốm Bùi Thu',
  role: 'artisan',
  workshop_id: '301',
  session_level: 'normal',
};

describe('PublicLayout', () => {
  it('renders public navigation and auth links for guests', () => {
    const html = renderToStaticMarkup(
      createElement(
        AuthContext.Provider,
        { value: makeAuth(null) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/map'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(PublicLayout) },
              createElement(Route, {
                path: '/map',
                element: createElement(ComingSoonPage, {
                  screenCode: 'SCR-PUB-02',
                  title: 'Bản đồ số làng nghề',
                  owner: 'Người A',
                }),
              }),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('Gốm &amp; Những điều an yên');
    expect(html).toContain('Gốm mộc. Đời ấm.');
    expect(html).toContain('Giới thiệu');
    expect(html).toContain('Bản đồ');
    expect(html).toContain('Sản phẩm');
    expect(html).toContain('Xưởng gốm');
    expect(html).toContain('Bảng tin');
    expect(html).toContain('Đặt hàng');
    expect(html).toContain('Tìm kiếm ...');
    expect(html).toContain('aria-label="Tài khoản"');
    expect(html).toContain('SCR-PUB-02');
  });

  it('renders authenticated user link and PageHeader breadcrumbs', () => {
    const html = renderToStaticMarkup(
      createElement(
        AuthContext.Provider,
        { value: makeAuth(artisanUser) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/catalog'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(PublicLayout) },
              createElement(Route, {
                path: '/catalog',
                element: createElement(PageHeader, {
                  title: 'Danh mục sản phẩm',
                  breadcrumbs: [{ label: 'Trang chủ', to: '/' }, { label: 'Sản phẩm' }],
                }),
              }),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('Vào cổng của Xưởng Gốm Bùi Thu');
    expect(html).toContain('Danh mục sản phẩm');
    expect(html).toContain('aria-label="Breadcrumb"');
  });

  it('renders compact header variant for QR traceability pages', () => {
    const html = renderToStaticMarkup(
      createElement(
        AuthContext.Provider,
        { value: makeAuth(null) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/traceability/BT-01'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(PublicLayout, { compactHeader: true }) },
              createElement(Route, {
                path: '/traceability/:batchCode',
                element: createElement('div', null, 'QR_CONTENT'),
              }),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('Truy xuất nguồn gốc');
    expect(html).toContain('QR_CONTENT');
    expect(html).not.toContain('Tìm kiếm ...');
  });
});

describe('Portal Layouts', () => {
  it('renders BuyerLayout and AdminLayout navigation items', () => {
    const buyerHtml = renderToStaticMarkup(
      createElement(
        AuthContext.Provider,
        { value: makeAuth({ ...artisanUser, role: 'buyer', workshop_id: null }) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/buyer/requests'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(BuyerLayout) },
              createElement(Route, {
                path: '/buyer/requests',
                element: createElement('div', null, 'BUYER_OUTLET'),
              }),
            ),
          ),
        ),
      ),
    );
    expect(buyerHtml).toContain('Cổng Khách mua sỉ');
    expect(buyerHtml).toContain('Danh sách yêu cầu sỉ');
    expect(buyerHtml).toContain('BUYER_OUTLET');

    const adminHtml = renderToStaticMarkup(
      createElement(
        AuthContext.Provider,
        { value: makeAuth({ ...artisanUser, role: 'admin', workshop_id: null }) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/admin/dashboard'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(AdminLayout) },
              createElement(Route, {
                path: '/admin/dashboard',
                element: createElement('div', null, 'ADMIN_OUTLET'),
              }),
            ),
          ),
        ),
      ),
    );
    expect(adminHtml).toContain('Cổng Ban quản lý');
    expect(adminHtml).toContain('Quản lý hộ gốm');
    expect(adminHtml).toContain('ADMIN_OUTLET');
  });

  it('shows yellow suspended warning banner in ArtisanLayout when workshop is suspended', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['workshops', 'own'], { data: { status: 'suspended' } });

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          AuthContext.Provider,
          { value: makeAuth(artisanUser) },
          createElement(
            MemoryRouter,
            { initialEntries: ['/artisan/dashboard'] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                { element: createElement(ArtisanLayout) },
                createElement(Route, {
                  path: '/artisan/dashboard',
                  element: createElement('div', null, 'ARTISAN_OUTLET'),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('tạm ngừng hoạt động');
    expect(html).toContain('ARTISAN_OUTLET');
  });

  it('hides suspended warning banner in ArtisanLayout when workshop is active', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['workshops', 'own'], { data: { status: 'active' } });

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          AuthContext.Provider,
          { value: makeAuth(artisanUser) },
          createElement(
            MemoryRouter,
            { initialEntries: ['/artisan/dashboard'] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                { element: createElement(ArtisanLayout) },
                createElement(Route, {
                  path: '/artisan/dashboard',
                  element: createElement('div', null, 'ARTISAN_OUTLET'),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(html).not.toContain('tạm ngừng hoạt động');
  });
});
