import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import {
  AuthContext,
  getDefaultRouteForRole,
  type AuthContextValue,
  type AuthUser,
} from '../../src/app/providers/AuthProvider';
import { GuestOnlyRoute, ProtectedRoute } from '../../src/app/providers/ProtectedRoute';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isLoading: false,
    refreshSession: vi.fn().mockResolvedValue(null),
    setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
    clearSession: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const buyerUser: AuthUser = {
  id: '101',
  username: 'buyer_demo',
  display_name: 'Khách mẫu',
  role: 'buyer',
  workshop_id: null,
  session_level: 'normal',
};

const tempArtisanUser: AuthUser = {
  id: '201',
  username: 'artisan_demo',
  display_name: null,
  role: 'artisan',
  workshop_id: '301',
  session_level: 'temp_password',
};

function renderRoute(
  initialPath: string,
  authValue: AuthContextValue,
): string {
  return renderToStaticMarkup(
    createElement(
      AuthContext.Provider,
      { value: authValue },
      createElement(
        MemoryRouter,
        { initialEntries: [initialPath] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/login',
            element: createElement(
              GuestOnlyRoute,
              null,
              createElement('div', null, 'LOGIN_PAGE'),
            ),
          }),
          createElement(Route, {
            path: '/account/password',
            element: createElement(
              ProtectedRoute,
              { allowTempPassword: true },
              createElement('div', null, 'PASSWORD_PAGE'),
            ),
          }),
          createElement(Route, {
            path: '/buyer/requests',
            element: createElement(
              ProtectedRoute,
              { allowedRoles: ['buyer'] },
              createElement('div', null, 'BUYER_PAGE'),
            ),
          }),
          createElement(Route, {
            path: '/admin/dashboard',
            element: createElement(
              ProtectedRoute,
              { allowedRoles: ['admin'] },
              createElement('div', null, 'ADMIN_PAGE'),
            ),
          }),
        ),
      ),
    ),
  );
}

describe('getDefaultRouteForRole', () => {
  it('maps each role to its portal home route', () => {
    expect(getDefaultRouteForRole('buyer')).toBe('/buyer/requests');
    expect(getDefaultRouteForRole('artisan')).toBe('/artisan/dashboard');
    expect(getDefaultRouteForRole('admin')).toBe('/admin/dashboard');
  });
});

describe('ProtectedRoute & GuestOnlyRoute', () => {
  it('renders loading fallback while session is loading', () => {
    const html = renderRoute('/buyer/requests', createAuthValue({ isLoading: true }));
    expect(html).toContain('Đang kiểm tra phiên đăng nhập...');
  });

  it('allows matching role with normal session and blocks unauthenticated user', () => {
    expect(renderRoute('/buyer/requests', createAuthValue({ user: buyerUser }))).toContain(
      'BUYER_PAGE',
    );
    expect(renderRoute('/buyer/requests', createAuthValue({ user: null }))).not.toContain(
      'BUYER_PAGE',
    );
  });

  it('blocks temp_password on private routes but allows /account/password', () => {
    expect(
      renderRoute('/buyer/requests', createAuthValue({ user: tempArtisanUser })),
    ).not.toContain('BUYER_PAGE');
    expect(
      renderRoute('/account/password', createAuthValue({ user: tempArtisanUser })),
    ).toContain('PASSWORD_PAGE');
  });

  it('blocks wrong role and redirects authenticated users away from GuestOnlyRoute', () => {
    expect(
      renderRoute('/admin/dashboard', createAuthValue({ user: buyerUser })),
    ).not.toContain('ADMIN_PAGE');
    expect(renderRoute('/login', createAuthValue({ user: null }))).toContain('LOGIN_PAGE');
    expect(renderRoute('/login', createAuthValue({ user: buyerUser }))).not.toContain(
      'LOGIN_PAGE',
    );
  });
});
