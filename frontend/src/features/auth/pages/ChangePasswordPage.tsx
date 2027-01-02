import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { getDefaultRouteForRole, useAuth } from '@/app/providers/AuthProvider';
import { useToastContext } from '@/app/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { changePassword, changeTempPassword } from '../api/auth.api';
import { AuthSplitShell } from '../components/AuthSplitShell';
import {
  changePasswordResolver,
  type ChangePasswordFormValues,
} from '../schemas/auth.schema';

export default function ChangePasswordPage() {
  const { user, clearSession, logout } = useAuth();
  const { showToast } = useToastContext();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const isTemp = user?.session_level === 'temp_password';

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: changePasswordResolver,
    defaultValues: {
      current_password: '',
      new_password: '',
      new_password_confirmation: '',
    },
  });

  const currentVal = watch('current_password');
  const newVal = watch('new_password');
  const confirmVal = watch('new_password_confirmation');

  const hasMinLength = newVal.length >= 12;
  const isDifferent = newVal.length > 0 && newVal !== currentVal;
  const matchesConfirm = confirmVal.length > 0 && newVal === confirmVal;

  const mutation = useMutation({
    mutationFn: (values: ChangePasswordFormValues) =>
      isTemp
        ? changeTempPassword({
            current_temp_password: values.current_password,
            new_password: values.new_password,
            new_password_confirmation: values.new_password_confirmation,
          })
        : changePassword(values),
    onSuccess: async () => {
      await clearSession();
      showToast('Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.', 'success');
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const currentErr =
          findFieldError(err.errors, 'current_password') ??
          findFieldError(err.errors, 'current_temp_password');
        const newErr = findFieldError(err.errors, 'new_password');
        const confirmErr = findFieldError(err.errors, 'new_password_confirmation');

        if (currentErr) setError('current_password', { message: currentErr });
        if (newErr) setError('new_password', { message: newErr });
        if (confirmErr) setError('new_password_confirmation', { message: confirmErr });
        if (currentErr || newErr || confirmErr) return;

        if (err.status === 429 && err.retryAfter) {
          setFormError(`Bạn thử quá nhiều lần. Vui lòng thử lại sau ${err.retryAfter} giây.`);
          return;
        }
        setFormError(err.message);
        return;
      }
      setFormError('Không thể đổi mật khẩu. Vui lòng thử lại.');
    },
  });

  return (
    <AuthSplitShell mode="password">
      <div className="mb-5">
        <span className="inline-flex rounded-full bg-porcelain px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-terracotta uppercase">
          {isTemp ? 'Bắt buộc đổi mật khẩu lần đầu' : 'Bảo mật tài khoản'}
        </span>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-charcoal">
          Đổi mật khẩu <span className="font-brand font-normal text-charcoal">vCraft</span>
        </h1>
      </div>

      {isTemp && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-ochre/40 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
        >
          <ShieldAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ochre" />
          <p>
            Bạn đang đăng nhập bằng mật khẩu tạm. Hãy đặt mật khẩu mới (tối thiểu 12 ký tự), sau đó
            đăng nhập lại để vào cổng làm việc.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-kiln-red/30 bg-rose-50 px-4 py-3 text-sm text-kiln-red"
        >
          {formError}
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setFormError(null);
          mutation.mutate(values);
        })}
        className="flex flex-col gap-4"
      >
        <FormField
          label={isTemp ? 'Mật khẩu tạm hiện tại' : 'Mật khẩu hiện tại'}
          htmlFor="cp-current"
          required
          error={errors.current_password?.message}
        >
          <div className="relative">
            <Input
              id="cp-current"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder={isTemp ? 'Nhập mật khẩu tạm' : 'Nhập mật khẩu hiện tại'}
              hasError={Boolean(errors.current_password)}
              className="pr-12"
              {...register('current_password')}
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

        <FormField
          label="Mật khẩu mới"
          htmlFor="cp-new"
          required
          error={errors.new_password?.message}
        >
          <Input
            id="cp-new"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Tối thiểu 12 ký tự"
            hasError={Boolean(errors.new_password)}
            {...register('new_password')}
          />
        </FormField>

        <FormField
          label="Xác nhận mật khẩu mới"
          htmlFor="cp-confirm"
          required
          error={errors.new_password_confirmation?.message}
        >
          <Input
            id="cp-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            hasError={Boolean(errors.new_password_confirmation)}
            {...register('new_password_confirmation')}
          />
        </FormField>

        <div className="flex flex-wrap gap-2 text-xs">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5',
              hasMinLength
                ? 'border-celadon/40 bg-emerald-50 font-medium text-celadon'
                : 'border-brand-200 bg-porcelain text-muted',
            )}
          >
            <Check size={12} aria-hidden="true" />
            Tối thiểu 12 ký tự
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5',
              isDifferent
                ? 'border-celadon/40 bg-emerald-50 font-medium text-celadon'
                : 'border-brand-200 bg-porcelain text-muted',
            )}
          >
            <Check size={12} aria-hidden="true" />
            Khác mật khẩu cũ
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5',
              matchesConfirm
                ? 'border-celadon/40 bg-emerald-50 font-medium text-celadon'
                : 'border-brand-200 bg-porcelain text-muted',
            )}
          >
            <Check size={12} aria-hidden="true" />
            Khớp xác nhận
          </span>
        </div>

        <Button
          type="submit"
          isLoading={mutation.isPending}
          loadingLabel="Đang cập nhật mật khẩu..."
          className="mt-1 w-full rounded-full"
        >
          Xác nhận đổi mật khẩu
        </Button>
      </form>

      <div className="mt-5 text-center text-sm text-muted">
        {isTemp ? (
          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate('/login', { replace: true }));
            }}
            className="font-medium text-kiln-red hover:underline"
          >
            Đăng xuất
          </button>
        ) : (
          user && (
            <Link
              to={getDefaultRouteForRole(user.role)}
              className="font-medium text-terracotta hover:underline"
            >
              Quay lại cổng làm việc
            </Link>
          )
        )}
      </div>
    </AuthSplitShell>
  );
}
