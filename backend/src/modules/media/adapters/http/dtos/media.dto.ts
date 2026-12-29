import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';
import type { ImageContextType } from '../../../domain/value-objects/image-context';
import type { UploadScopeResult, UploadImageResult } from '../../../application/dtos/media-use-case.dtos';

export const MediaUploadBodySchema = z.strictObject({
  context_type: z.string().trim().optional(),
  context_id: z.string().trim().optional(),
  target_workshop_id: z.string().trim().optional(),
  initial_workshop_key: z.string().trim().optional(),
});

export class MediaUploadBodyDto extends createZodDto(MediaUploadBodySchema) {}

export const CurrentImageParamsSchema = z.strictObject({
  contextType: z.string().min(1),
  contextId: z.string().min(1),
  imageId: z.string().min(1),
  variant: z.string().min(1),
});

export class CurrentImageParamsDto extends createZodDto(CurrentImageParamsSchema) {}

export const PendingImageParamsSchema = z.strictObject({
  imageId: z.string().min(1),
  variant: z.string().min(1),
});

export class PendingImageParamsDto extends createZodDto(PendingImageParamsSchema) {}

export const HistoryImageParamsSchema = z.strictObject({
  historyId: z.string().min(1),
  imageId: z.string().min(1),
  variant: z.string().min(1),
});

export class HistoryImageParamsDto extends createZodDto(HistoryImageParamsSchema) {}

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
