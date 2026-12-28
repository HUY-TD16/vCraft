import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { getDefaultRouteForRole, useAuth } from '@/app/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/lib/api-client';
import { login } from '../api/auth.api';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { loginResolver, type LoginFormValues } from '../schemas/auth.schema';

interface RedirectState {
  readonly from?: { readonly pathname?: string };
}

export default function LoginPage() {
  const { setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: loginResolver,
    defaultValues: { username: '', password: '' },
  });

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: async (response) => {
      setFormError(null);
      const { user } = response.data;
      await setAuthenticatedUser(user);

      if (user.session_level === 'temp_password') {
        navigate('/account/password', { replace: true });
        return;
      }

      const fromPath = (location.state as RedirectState | null)?.from?.pathname;
      const target =
        fromPath && fromPath !== '/login' && fromPath !== '/register'
          ? fromPath
          : getDefaultRouteForRole(user.role);
      navigate(target, { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const usernameErr = findFieldError(err.errors, 'username');
        const passwordErr = findFieldError(err.errors, 'password');
        if (usernameErr) setError('username', { message: usernameErr });
        if (passwordErr) setError('password', { message: passwordErr });
        if (usernameErr || passwordErr) return;

        if (err.status === 429 && err.retryAfter) {
          setFormError(
            `Bạn thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${err.retryAfter} giây.`,
          );
          return;
        }
        setFormError(err.message);
        return;
      }
      setFormError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    },
  });

  return (
    <AuthSplitShell mode="login">
      <h1 className="mb-6 font-serif text-3xl font-semibold text-charcoal">
        Đăng nhập <span className="font-brand font-normal text-charcoal">vCraft</span>
      </h1>

      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-kiln-red/30 bg-rose-50 px-4 py-3 text-sm text-kiln-red"
        >
          {formError}
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setFormError(null);
          loginMutation.mutate(values);
        })}
        className="flex flex-col gap-4"
      >
        <FormField
          label="Tên đăng nhập"
          htmlFor="login-username"
          required
          error={errors.username?.message}
        >
          <Input
            id="login-username"
            autoComplete="username"
            placeholder="Nhập tên đăng nhập"
            hasError={Boolean(errors.username)}
            {...register('username')}
          />
        </FormField>

        <FormField
          label="Mật khẩu"
          htmlFor="login-password"
          required
          error={errors.password?.message}
        >
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              hasError={Boolean(errors.password)}
              className="pr-12"
              {...register('password')}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-0 right-0 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-lg text-muted hover:text-charcoal"
            >
              {showPassword ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>

        <Button
          type="submit"
          isLoading={loginMutation.isPending}
          loadingLabel="Đang đăng nhập..."
          className="mt-2 w-full rounded-full"
        >
          Đăng nhập
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Chưa có tài khoản mua sỉ?{' '}
        <Link to="/register" className="font-semibold text-terracotta hover:underline">
          Đăng ký Buyer
        </Link>
      </p>
    </AuthSplitShell>
  );
}
