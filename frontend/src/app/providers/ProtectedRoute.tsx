import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { getDefaultRouteForRole, useAuth, type UserRole } from './AuthProvider';

export interface ProtectedRouteProps {
  readonly allowedRoles?: readonly UserRole[];
  readonly allowTempPassword?: boolean;
  readonly children?: ReactNode;
}

function AuthLoadingFallback() {
  return (
    <div
      role="status"
      className="flex min-h-screen items-center justify-center bg-porcelain text-sm text-muted"
    >
      Đang kiểm tra phiên đăng nhập...
    </div>
  );
}

export function ProtectedRoute({
  allowedRoles,
  allowTempPassword = false,
  children,
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingFallback />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.session_level === 'temp_password' && !allowTempPassword) {
    return <Navigate to="/account/password" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children ?? <Outlet />;
}

export function GuestOnlyRoute({ children }: { readonly children?: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingFallback />;
  }

  if (user) {
    const target =
      user.session_level === 'temp_password'
        ? '/account/password'
        : getDefaultRouteForRole(user.role);
    return <Navigate to={target} replace />;
  }

  return children ?? <Outlet />;
}
