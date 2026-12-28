import { lazy } from 'react';
import type { RouteObject } from 'react-router';
import { GuestOnlyRoute, ProtectedRoute } from '@/app/providers/ProtectedRoute';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const RegisterBuyerPage = lazy(() => import('@/features/auth/pages/RegisterBuyerPage'));

export const authPublicRoutes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <GuestOnlyRoute>
        <LoginPage />
      </GuestOnlyRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestOnlyRoute>
        <RegisterBuyerPage />
      </GuestOnlyRoute>
    ),
  },
  {
    path: '/account/password',
    element: (
      <ProtectedRoute allowTempPassword>
        <ComingSoonPage screenCode="SCR-AUTH-03" title="Đổi mật khẩu" owner="Người A" />
      </ProtectedRoute>
    ),
  },
];
