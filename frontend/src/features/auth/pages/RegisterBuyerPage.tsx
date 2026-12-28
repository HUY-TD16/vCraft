import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check, Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { useToastContext } from '@/app/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { registerBuyer } from '../api/auth.api';
import { AuthSplitShell } from '../components/AuthSplitShell';
import {
  registerBuyerResolver,
  type RegisterBuyerFormValues,
} from '../schemas/auth.schema';

const FORM_FIELDS = [
  'username',
  'display_name',
  'phone',
  'password',
  'password_confirmation',
] as const;

export default function RegisterBuyerPage() {
  const { showToast } = useToastContext();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<RegisterBuyerFormValues>({
    resolver: registerBuyerResolver,
    defaultValues: {
      username: '',
      display_name: '',
      phone: '',
      password: '',
      password_confirmation: '',
    },
  });

  const passwordValue = watch('password');
  const confirmValue = watch('password_confirmation');
  const hasMinLength = passwordValue.length >= 12;
  const passwordsMatch = confirmValue.length > 0 && passwordValue === confirmValue;

  const registerMutation = useMutation({
    mutationFn: (values: RegisterBuyerFormValues) =>
      registerBuyer({
        username: values.username,
        display_name: values.display_name,
        password: values.password,
        password_confirmation: values.password_confirmation,
        ...(values.phone ? { phone: values.phone } : {}),
      }),
    onSuccess: () => {
      showToast('Đăng ký tài khoản Buyer thành công. Vui lòng đăng nhập.', 'success');
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.code === 'USERNAME_TAKEN') {
          setError('username', { message: err.message });
          return;
        }
        let hasFieldError = false;
        for (const field of FORM_FIELDS) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            setError(field, { message: msg });
            hasFieldError = true;
          }
        }
        if (hasFieldError) return;
        setFormError(err.message);
        return;
      }
      setFormError('Không thể đăng ký tài khoản. Vui lòng thử lại.');
    },
  });

  return (
    <AuthSplitShell
      mode="register"
      eyebrow="Cổng đặt hàng mua sỉ B2B"
      heading="Đặt gốm tận xưởng. Chốt giá minh bạch."
      subheading="Tạo tài khoản Khách mua sỉ để gửi quy cách đặt chế tác, so sánh báo giá trực tiếp từ nhiều hộ Bát Tràng và theo dõi tiến độ từng phần việc."
      artworkSrc="/cards/card-02.webp"
      artworkAlt="Bộ bàn ăn gốm mộc vẽ tay Bát Tràng"
      artworkCaption="LÔ #BT-02 • BÀN ĂN GỐM MỘC NUNG 1.280°C"
    >
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-semibold text-charcoal">
          Đăng ký tài khoản Buyer
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Dành cho doanh nghiệp, nhà hàng, khách sạn và đối tác đặt gốm số lượng lớn.
        </p>
      </div>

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
          registerMutation.mutate(values);
        })}
        className="flex flex-col gap-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Tên đăng nhập"
            htmlFor="reg-username"
            required
            hint="4–32 ký tự (a-z, 0-9, ., _)."
            error={errors.username?.message}
          >
            <Input
              id="reg-username"
              autoComplete="username"
              placeholder="VD: buyer_an_nam"
              hasError={Boolean(errors.username)}
              {...register('username')}
            />
          </FormField>

          <FormField
            label="Số điện thoại"
            htmlFor="reg-phone"
            hint="Tùy chọn (VD: 0912345678)."
            error={errors.phone?.message}
          >
            <Input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              placeholder="0912345678"
              hasError={Boolean(errors.phone)}
              {...register('phone')}
            />
          </FormField>
        </div>

        <FormField
          label="Tên đơn vị / Cá nhân"
          htmlFor="reg-display-name"
          required
          error={errors.display_name?.message}
        >
          <Input
            id="reg-display-name"
            autoComplete="organization"
            placeholder="VD: Công ty Gốm Sứ An Nam"
            hasError={Boolean(errors.display_name)}
            {...register('display_name')}
          />
        </FormField>

        <FormField
          label="Mật khẩu"
          htmlFor="reg-password"
          required
          error={errors.password?.message}
        >
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Tối thiểu 12 ký tự"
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
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </FormField>

        <FormField
          label="Xác nhận mật khẩu"
          htmlFor="reg-password-confirm"
          required
          error={errors.password_confirmation?.message}
        >
          <Input
            id="reg-password-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu"
            hasError={Boolean(errors.password_confirmation)}
            {...register('password_confirmation')}
          />
        </FormField>

        <div className="flex flex-wrap gap-3 text-xs">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1',
              hasMinLength
                ? 'border-celadon/40 bg-emerald-50 font-medium text-celadon'
                : 'border-brand-200 bg-porcelain text-muted',
            )}
          >
            <Check size={13} aria-hidden="true" />
            Tối thiểu 12 ký tự
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1',
              passwordsMatch
                ? 'border-celadon/40 bg-emerald-50 font-medium text-celadon'
                : 'border-brand-200 bg-porcelain text-muted',
            )}
          >
            <Check size={13} aria-hidden="true" />
            Khớp mật khẩu xác nhận
          </span>
        </div>

        <Button
          type="submit"
          isLoading={registerMutation.isPending}
          loadingLabel="Đang tạo tài khoản..."
          className="mt-2 w-full rounded-full"
        >
          Tạo tài khoản Buyer
        </Button>
      </form>

      <p className="mt-6 border-t border-brand-200 pt-4 text-center text-sm text-muted">
        Đã có tài khoản?{' '}
        <Link to="/login" className="font-medium text-terracotta hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AuthSplitShell>
  );
}
