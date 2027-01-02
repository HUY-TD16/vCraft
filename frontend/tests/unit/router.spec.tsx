import { Suspense, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import {
  AuthContext,
  type AuthContextValue,
  type AuthUser,
} from '../../src/app/providers/AuthProvider';
import { appRoutes } from '../../src/app/router';

function renderAppAt(path: string, user: AuthUser | null = null): string {
  const queryClient = new QueryClient();
  const authValue: AuthContextValue = {
    user,
    isLoading: false,
    refreshSession: vi.fn().mockResolvedValue(user),
    setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
    clearSession: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });

  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        AuthContext.Provider,
        { value: authValue },
        createElement(
          Suspense,
          { fallback: createElement('div', null, 'SUSPENSE_FALLBACK') },
          createElement(RouterProvider, { router }),
        ),
      ),
    ),
  );
}

const makeUser = (role: AuthUser['role']): AuthUser => ({
  id: '1',
  username: `${role}_demo`,
  display_name: role,
  role,
  workshop_id: role === 'artisan' ? '301' : null,
  session_level: 'normal',
});

describe('appRoutes', () => {
  it('resolves public and QR routes across domain files', () => {
    expect(renderAppAt('/map')).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/catalog')).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/catalog/701')).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/community')).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/login')).toContain('SUSPENSE_FALLBACK');

    expect(renderAppAt('/traceability/BT-01')).toContain('SUSPENSE_FALLBACK');
  });

  it('resolves portal routes for matching authenticated roles', () => {
    expect(renderAppAt('/buyer/requests', makeUser('buyer'))).toContain('SCR-BUY-01');
    expect(renderAppAt('/artisan/dashboard', makeUser('artisan'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/artisan/products', makeUser('artisan'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/artisan/batches', makeUser('artisan'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/artisan/batches/901/stages', makeUser('artisan'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/artisan/batches/901/qr', makeUser('artisan'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/artisan/allocations', makeUser('artisan'))).toContain('SCR-ART-09');
    expect(renderAppAt('/admin/dashboard', makeUser('admin'))).toContain('SCR-ADM-01');
    expect(renderAppAt('/admin/artisans', makeUser('admin'))).toContain('SUSPENSE_FALLBACK');
    expect(renderAppAt('/admin/categories', makeUser('admin'))).toContain('SUSPENSE_FALLBACK');
  });

  it('renders 404 NotFoundPage for unknown paths', () => {
    const html = renderAppAt('/duong-dan-khong-ton-tai');
    expect(html).toContain('404');
    expect(html).toContain('Không tìm thấy trang');
  });
});
