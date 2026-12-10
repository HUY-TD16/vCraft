import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  apiClient,
  ensureCsrfToken,
  resetCsrfToken,
  subscribeAuthEvents,
} from '@/lib/api-client';
import { API_ERROR_MESSAGES } from '@/lib/error-messages';
import { useToastContext } from './ToastProvider';

export type UserRole = 'buyer' | 'artisan' | 'admin';
export type AuthSessionLevel = 'normal' | 'temp_password';

export interface AuthUser {
  readonly id: string;
  readonly username: string;
  readonly display_name: string | null;
  readonly role: UserRole;
  readonly workshop_id: string | null;
  readonly session_level: AuthSessionLevel;
}

interface MeResponse {
  readonly data: AuthUser;
}

export interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly isLoading: boolean;
  readonly refreshSession: () => Promise<AuthUser | null>;
  readonly setAuthenticatedUser: (nextUser: AuthUser) => Promise<void>;
  readonly clearSession: () => Promise<void>;
  readonly logout: () => Promise<void>;
}

const DEFAULT_ROLE_ROUTES: Record<UserRole, string> = {
  buyer: '/buyer/requests',
  artisan: '/artisan/dashboard',
  admin: '/admin/dashboard',
};

export function getDefaultRouteForRole(role: UserRole): string {
  return DEFAULT_ROLE_ROUTES[role];
}

async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const response = await apiClient.get<MeResponse>('/auth/me', {
      skipAuthEvents: true,
    });
    return response.data;
  } catch {
    return null;
  }
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const rotateCsrf = useCallback(async () => {
    resetCsrfToken();
    await ensureCsrfToken().catch(() => undefined);
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    const current = await fetchCurrentUser();
    setUser(current);
    return current;
  }, []);

  const setAuthenticatedUser = useCallback(
    async (nextUser: AuthUser) => {
      queryClient.clear();
      setUser(nextUser);
      await rotateCsrf();
    },
    [queryClient, rotateCsrf],
  );

  const clearSession = useCallback(async () => {
    setUser(null);
    queryClient.clear();
    await rotateCsrf();
  }, [queryClient, rotateCsrf]);

  const logout = useCallback(async () => {
    await apiClient.post('/auth/logout', {}, { skipAuthEvents: true }).catch(() => undefined);
    await clearSession();
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    (async () => {
      await ensureCsrfToken().catch(() => undefined);
      const current = await fetchCurrentUser();
      if (active) {
        setUser(current);
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return subscribeAuthEvents((event) => {
      if (event === 'session-expired') {
        setUser(null);
        queryClient.clear();
        resetCsrfToken();
        showToast(API_ERROR_MESSAGES.SESSION_EXPIRED, 'warning');
      } else if (event === 'temp-password-restricted') {
        setUser((prev) => (prev ? { ...prev, session_level: 'temp_password' } : prev));
        showToast(API_ERROR_MESSAGES.TEMP_PASSWORD_RESTRICTED, 'warning');
      }
    });
  }, [queryClient, showToast]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      refreshSession,
      setAuthenticatedUser,
      clearSession,
      logout,
    }),
    [clearSession, isLoading, logout, refreshSession, setAuthenticatedUser, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
