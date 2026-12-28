import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../src/app/providers/AuthProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import LoginPage from '../../src/features/auth/pages/LoginPage';
import RegisterBuyerPage from '../../src/features/auth/pages/RegisterBuyerPage';
import { loginSchema, registerBuyerSchema } from '../../src/features/auth/schemas/auth.schema';

const guestAuth: AuthContextValue = {
  user: null,
  isLoading: false,
  refreshSession: vi.fn().mockResolvedValue(null),
  setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
  clearSession: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
};

function renderAuthPage(page: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(
        ToastProvider,
        null,
        createElement(
          AuthContext.Provider,
          { value: guestAuth },
          createElement(MemoryRouter, null, page),
        ),
      ),
    ),
  );
}

describe('auth schemas', () => {
  it('validates login credentials', () => {
    expect(loginSchema.safeParse({ username: '   ', password: 'abc' }).success).toBe(false);
    expect(loginSchema.safeParse({ username: 'buyer_demo', password: 'secret' }).success).toBe(
      true,
    );
  });

  it('validates buyer registration including password confirmation and optional phone', () => {
    expect(
      registerBuyerSchema.safeParse({
        username: 'ab',
        display_name: 'An Nam',
        phone: '',
        password: 'Password123456',
        password_confirmation: 'Password123456',
      }).success,
    ).toBe(false);

    expect(
      registerBuyerSchema.safeParse({
        username: 'buyer_an_nam',
        display_name: 'Công ty An Nam',
        phone: '123',
        password: 'Password123456',
        password_confirmation: 'Password123456',
      }).success,
    ).toBe(false);

    expect(
      registerBuyerSchema.safeParse({
        username: 'buyer_an_nam',
        display_name: 'Công ty An Nam',
        phone: '',
        password: 'Password123456',
        password_confirmation: 'KhacMatKhau123',
      }).success,
    ).toBe(false);

    expect(
      registerBuyerSchema.safeParse({
        username: 'buyer_an_nam',
        display_name: 'Công ty An Nam',
        phone: '0912345678',
        password: 'Password123456',
        password_confirmation: 'Password123456',
      }).success,
    ).toBe(true);
  });
});

describe('LoginPage & RegisterBuyerPage', () => {
  it('renders LoginPage editorial layout, password toggle and link to /register', () => {
    const html = renderAuthPage(createElement(LoginPage));
    expect(html).toContain('Đăng nhập hệ thống');
    expect(html).toContain('Giữ lửa nghề. Rõ nguồn gốc.');
    expect(html).toContain('aria-label="Hiện mật khẩu"');
    expect(html).toContain('href="/register"');
  });

  it('renders RegisterBuyerPage editorial layout, password rules and link to /login', () => {
    const html = renderAuthPage(createElement(RegisterBuyerPage));
    expect(html).toContain('Đăng ký tài khoản Buyer');
    expect(html).toContain('Tối thiểu 12 ký tự');
    expect(html).toContain('Khớp mật khẩu xác nhận');
    expect(html).toContain('href="/login"');
  });
});
