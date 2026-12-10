import type { RouteObject } from 'react-router';
import { GuestOnlyRoute, ProtectedRoute } from '@/app/providers/ProtectedRoute';
import { ComingSoonPage } from '@/components/shared/ComingSoonPage';

export const authPublicRoutes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <GuestOnlyRoute>
        <ComingSoonPage screenCode="SCR-AUTH-01" title="Đăng nhập hệ thống" owner="Người A" />
      </GuestOnlyRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestOnlyRoute>
        <ComingSoonPage
          screenCode="SCR-AUTH-02"
          title="Đăng ký tài khoản Buyer"
          owner="Người A"
        />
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
