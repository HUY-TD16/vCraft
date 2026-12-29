import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import { z } from 'zod';
import type { WorkshopStatus } from '../types/workshop.types';

const USERNAME_RE = /^[a-zA-Z0-9._]+$/;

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

export interface CreateArtisanFormValues {
  username: string;
  workshop_name: string;
  address: string;
}

export const createArtisanSchema = z.object({
  username: z
    .string()
    .trim()
    .min(4, 'Tên đăng nhập từ 4 đến 32 ký tự.')
    .max(32, 'Tên đăng nhập từ 4 đến 32 ký tự.')
    .regex(USERNAME_RE, 'Chỉ gồm chữ cái, số, dấu chấm (.) hoặc gạch dưới (_).'),
  workshop_name: z
    .string()
    .trim()
    .min(2, 'Tên xưởng gốm từ 2 đến 200 ký tự.')
    .max(200, 'Tên xưởng gốm từ 2 đến 200 ký tự.'),
  address: z.string().trim().max(500, 'Địa chỉ tối đa 500 ký tự.'),
});

export interface AdminResetPasswordFormValues {
  admin_current_password: string;
  reason: string;
  verification_evidence: string;
}

export const adminResetPasswordSchema = z.object({
  admin_current_password: z
    .string()
    .min(1, 'Vui lòng nhập mật khẩu hiện tại của Admin để xác nhận.'),
  reason: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập lý do cấp lại mật khẩu.')
    .max(500, 'Lý do tối đa 500 ký tự.'),
  verification_evidence: z
    .string()
    .trim()
    .min(1, 'Vui lòng ghi rõ căn cứ xác minh danh tính.')
    .max(1000, 'Căn cứ xác minh tối đa 1.000 ký tự.'),
});

export interface ChangeWorkshopStatusFormValues {
  status: WorkshopStatus;
  reason: string;
}

export const changeWorkshopStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập lý do thay đổi trạng thái xưởng.')
    .max(500, 'Lý do tối đa 500 ký tự.'),
});

export interface ArtisanProfileFormValues {
  name: string;
  address: string;
  story: string;
  latitude: string;
  longitude: string;
}

function parseOptionalCoord(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : 'invalid';
}

export const artisanProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tên xưởng gốm.')
      .max(200, 'Tên xưởng tối đa 200 ký tự.'),
    address: z.string().trim().max(500, 'Địa chỉ tối đa 500 ký tự.'),
    story: z.string().trim().max(5000, 'Câu chuyện nghề tối đa 5.000 ký tự.'),
    latitude: z.string().trim(),
    longitude: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    const lat = parseOptionalCoord(data.latitude);
    const lng = parseOptionalCoord(data.longitude);

    if (lat === 'invalid') {
      ctx.addIssue({
        code: 'custom',
        path: ['latitude'],
        message: 'Vĩ độ không hợp lệ.',
      });
    } else if (lat !== null && (lat < -90 || lat > 90)) {
      ctx.addIssue({
        code: 'custom',
        path: ['latitude'],
        message: 'Vĩ độ phải nằm trong khoảng -90 đến 90.',
      });
    }

    if (lng === 'invalid') {
      ctx.addIssue({
        code: 'custom',
        path: ['longitude'],
        message: 'Kinh độ không hợp lệ.',
      });
    } else if (lng !== null && (lng < -180 || lng > 180)) {
      ctx.addIssue({
        code: 'custom',
        path: ['longitude'],
        message: 'Kinh độ phải nằm trong khoảng -180 đến 180.',
      });
    }

    if (
      lat !== 'invalid' &&
      lng !== 'invalid' &&
      ((lat === null && lng !== null) || (lat !== null && lng === null))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['latitude'],
        message: 'Vĩ độ và kinh độ phải cùng có giá trị hoặc cùng để trống.',
      });
    }
  });

export const createArtisanResolver = createZodResolver(createArtisanSchema);
export const adminResetPasswordResolver = createZodResolver(adminResetPasswordSchema);
export const changeWorkshopStatusResolver = createZodResolver(changeWorkshopStatusSchema);
export const artisanProfileResolver = createZodResolver(artisanProfileSchema);
