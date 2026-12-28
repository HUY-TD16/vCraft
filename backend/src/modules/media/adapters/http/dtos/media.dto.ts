import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';
import type { ImageContextType } from '../../../domain/value-objects/image-context';
import type { UploadScopeResult, UploadImageResult } from '../../../application/dtos/media-use-case.dtos';

const POSITIVE_ID_REGEX = /^[1-9][0-9]{0,18}$/;

export const mediaPositiveIdSchema = z
  .string()
  .regex(POSITIVE_ID_REGEX)
  .refine(value => POSITIVE_ID_REGEX.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n);

export const mediaContextTypeSchema = z.enum([
  'workshop_profile',
  'certificate',
  'product',
  'journal_entry',
]);

const optionalMultipartId = z.union([mediaPositiveIdSchema, z.literal('')]).optional();

/**
 * Multipart fields arrive as strings. GlobalValidationPipe validates the strict allowlist
 * before the controller invokes UploadImageUseCase.
 */
export class MediaUploadBodyDto extends createZodDto(z.strictObject({
  context_type: mediaContextTypeSchema,
  context_id: optionalMultipartId,
  target_workshop_id: optionalMultipartId,
  initial_workshop_key: z.string().trim().min(1).max(64).optional(),
})) {}

export class CurrentImageParamsDto extends createZodDto(z.strictObject({
  contextType: z.string().min(1).max(64),
  contextId: mediaPositiveIdSchema,
  imageId: mediaPositiveIdSchema,
  variant: z.string().min(1).max(32),
})) {}

export class PendingImageParamsDto extends createZodDto(z.strictObject({
  imageId: mediaPositiveIdSchema,
  variant: z.string().min(1).max(32),
})) {}

export class HistoryImageParamsDto extends createZodDto(z.strictObject({
  historyId: mediaPositiveIdSchema,
  imageId: mediaPositiveIdSchema,
  variant: z.string().min(1).max(32),
})) {}

export class CreateUploadScopeBodyDto extends createZodDto(z.strictObject({})) {}

export interface UploadedImageDto {
  readonly image_id: string;
  readonly context_type: ImageContextType;
  readonly context_id: string | null;
  readonly thumbnail_url: string;
  readonly display_url: string;
  readonly unattached_expires_at: string;
}

export interface CreatedUploadScopeDto {
  readonly initial_workshop_key: string;
  readonly expires_at: string;
}

export type UploadedImageResult = UploadImageResult;
export type CreatedUploadScopeResult = UploadScopeResult;
