import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import { z } from 'zod';

const USERNAME_RE = /^[a-zA-Z0-9._]+$/;
const VN_PHONE_RE = /^0[0-9]{9,10}$/;

export interface LoginFormValues {
  username: string;
  password: string;
}

export interface RegisterBuyerFormValues {
  username: string;
  display_name: string;
  phone: string;
  password: string;
  password_confirmation: string;
}

export interface ChangePasswordFormValues {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
}

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập tên đăng nhập.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});

export const registerBuyerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(4, 'Tên đăng nhập từ 4 đến 32 ký tự.')
      .max(32, 'Tên đăng nhập từ 4 đến 32 ký tự.')
      .regex(USERNAME_RE, 'Chỉ gồm chữ cái, số, dấu chấm (.) hoặc gạch dưới (_).'),
    display_name: z
      .string()
      .trim()
      .min(2, 'Tên đơn vị / cá nhân từ 2 đến 100 ký tự.')
      .max(100, 'Tên đơn vị / cá nhân từ 2 đến 100 ký tự.'),
    phone: z
      .string()
      .trim()
      .max(20, 'Số điện thoại tối đa 20 ký tự.')
      .refine((value) => value === '' || VN_PHONE_RE.test(value), {
        message: 'Số điện thoại không hợp lệ (10–11 chữ số bắt đầu bằng 0, VD: 0912345678).',
      }),
    password: z
      .string()
      .min(12, 'Mật khẩu phải có từ 12 đến 128 ký tự.')
      .max(128, 'Mật khẩu phải có từ 12 đến 128 ký tự.'),
    password_confirmation: z
      .string()
      .min(12, 'Vui lòng xác nhận mật khẩu (12–128 ký tự).')
      .max(128, 'Vui lòng xác nhận mật khẩu (12–128 ký tự).'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['password_confirmation'],
  });

function createZodResolver<T extends FieldValues>(schema: z.ZodType<T>): Resolver<T> {
  return async (values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) {
      return { values: parsed.data, errors: {} };
    }

    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '');
      if (key && !errors[key]) {
        errors[key] = { type: 'validation', message: issue.message };
      }
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}

export const changePasswordSchema = z
  .object({
    current_password: z
      .string()
      .min(12, 'Mật khẩu hiện tại phải có từ 12 đến 128 ký tự.')
      .max(128, 'Mật khẩu hiện tại phải có từ 12 đến 128 ký tự.'),
    new_password: z
      .string()
      .min(12, 'Mật khẩu mới phải có từ 12 đến 128 ký tự.')
      .max(128, 'Mật khẩu mới phải có từ 12 đến 128 ký tự.'),
    new_password_confirmation: z
      .string()
      .min(12, 'Vui lòng xác nhận mật khẩu mới (12–128 ký tự).')
      .max(128, 'Vui lòng xác nhận mật khẩu mới (12–128 ký tự).'),
  })
  .refine((data) => data.new_password === data.new_password_confirmation, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['new_password_confirmation'],
  })
  .refine((data) => data.new_password !== data.current_password, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
    path: ['new_password'],
  });

export const loginResolver = createZodResolver(loginSchema);
export const registerBuyerResolver = createZodResolver(registerBuyerSchema);
export const changePasswordResolver = createZodResolver(changePasswordSchema);
