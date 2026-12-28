import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import {
  AuthContext,
  type AuthContextValue,
  type AuthUser,
} from '../../src/app/providers/AuthProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import ChangePasswordPage from '../../src/features/auth/pages/ChangePasswordPage';
import LoginPage from '../../src/features/auth/pages/LoginPage';
import RegisterBuyerPage from '../../src/features/auth/pages/RegisterBuyerPage';
import {
  changePasswordSchema,
  loginSchema,
  registerBuyerSchema,
} from '../../src/features/auth/schemas/auth.schema';

const guestAuth: AuthContextValue = {
  user: null,
  isLoading: false,
  refreshSession: vi.fn().mockResolvedValue(null),
  setAuthenticatedUser: vi.fn().mockResolvedValue(undefined),
  clearSession: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
};

function renderAuthPage(
  page: ReturnType<typeof createElement>,
  user: AuthUser | null = null,
): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(
        ToastProvider,
        null,
        createElement(
          AuthContext.Provider,
          { value: { ...guestAuth, user } },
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
  it('renders LoginPage collage layout, password toggle and link to /register', () => {
    const html = renderAuthPage(createElement(LoginPage));
    expect(html).toContain('Đăng nhập');
    expect(html).toContain('vCraft');
    expect(html).toContain('aria-label="Hiện mật khẩu"');
    expect(html).toContain('href="/register"');
  });

  it('renders RegisterBuyerPage collage layout, password rules and link to /login', () => {
    const html = renderAuthPage(createElement(RegisterBuyerPage));
    expect(html).toContain('Đăng ký');
    expect(html).toContain('Tối thiểu 12 ký tự');
    expect(html).toContain('Khớp mật khẩu xác nhận');
    expect(html).toContain('href="/login"');
  });

  it('validates changePasswordSchema and renders ChangePasswordPage for normal and temp sessions', () => {
    expect(
      changePasswordSchema.safeParse({
        current_password: 'OldPassword1234',
        new_password: 'OldPassword1234',
        new_password_confirmation: 'OldPassword1234',
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        current_password: 'OldPassword1234',
        new_password: 'NewPassword5678',
        new_password_confirmation: 'NewPassword5678',
      }).success,
    ).toBe(true);

    const tempHtml = renderAuthPage(createElement(ChangePasswordPage), {
      id: '201',
      username: 'artisan_demo',
      display_name: null,
      role: 'artisan',
      workshop_id: '301',
      session_level: 'temp_password',
    });
    expect(tempHtml).toContain('Bắt buộc đổi mật khẩu lần đầu');
    expect(tempHtml).toContain('Mật khẩu tạm hiện tại');

    const normalHtml = renderAuthPage(createElement(ChangePasswordPage), {
      id: '101',
      username: 'buyer_demo',
      display_name: 'Khách mẫu',
      role: 'buyer',
      workshop_id: null,
      session_level: 'normal',
    });
    expect(normalHtml).toContain('Bảo mật tài khoản');
    expect(normalHtml).toContain('Quay lại cổng làm việc');
  });
});
