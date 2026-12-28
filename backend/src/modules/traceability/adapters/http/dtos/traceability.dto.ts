import { z } from 'zod';
import { createZodDto, paginationQuery, queryInteger } from '../../../../../common/http/pipes/global-validation.pipe';

const POSITIVE_ID_REGEX = /^[1-9][0-9]{0,18}$/;
const positiveId = z
  .string()
  .regex(POSITIVE_ID_REGEX)
  .refine(value => POSITIVE_ID_REGEX.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n);
const batchStatus = z.enum(['draft', 'published']);
const journalWrite = z.strictObject({
  stage: z.string().trim().min(1).max(200),
  performed_at: z.iso.datetime({ offset: true }),
  notes: z.string().trim().max(10_000).nullable(),
  image_ids: z.array(positiveId).min(1).max(10),
});

export class BatchIdParamsDto extends createZodDto(z.strictObject({ id: positiveId })) {}
export class JournalEntryParamsDto extends createZodDto(z.strictObject({ id: positiveId, entryId: positiveId })) {}
export class JournalHistoryParamsDto extends createZodDto(z.strictObject({
  id: positiveId, entryId: positiveId, historyId: positiveId,
})) {}
export class QrTokenParamsDto extends createZodDto(z.strictObject({ qrToken: z.string().trim().min(1).max(64) })) {}

export class CreateBatchDto extends createZodDto(z.strictObject({ name: z.string().trim().min(1).max(200) })) {}
export class RenameBatchDto extends CreateBatchDto {}
export class JournalWriteDto extends createZodDto(journalWrite) {}
export class PublishBatchDto extends createZodDto(z.strictObject({})) {}
export class ArtisanBatchQueryDto extends createZodDto(z.strictObject({
  status: batchStatus.optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationQuery.shape,
})) {}
export class AdminBatchQueryDto extends createZodDto(z.strictObject({
  workshop_id: positiveId.optional(),
  status: batchStatus.optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationQuery.shape,
})) {}
export class JournalQueryDto extends createZodDto(z.strictObject({
  ...paginationQuery.shape,
  sort_by: z.literal('performed_at').optional(),
})) {}
export class HistoryQueryDto extends createZodDto(paginationQuery) {}
export class PublicTraceQueryDto extends createZodDto(paginationQuery) {}

export { positiveId, queryInteger };
