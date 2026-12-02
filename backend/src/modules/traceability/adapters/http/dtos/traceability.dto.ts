import { z } from 'zod';
import { createZodDto, paginationQuery, queryInteger } from '../../../../../common/http/pipes/global-validation.pipe';

const positiveId = z.string().regex(/^[1-9][0-9]{0,18}$/).refine(value => BigInt(value) <= 9_223_372_036_854_775_807n);
const batchStatus = z.enum(['draft', 'published']);
const journalWrite = z.strictObject({
  stage: z.string().trim().min(1).max(200),
  performed_at: z.iso.datetime({ offset: true }),
  notes: z.string().trim().max(10_000).nullable(),
  image_ids: z.array(positiveId).min(1).max(10),
});

export class CreateBatchDto extends createZodDto(z.strictObject({ name: z.string().trim().min(1).max(200) })) {}
export class RenameBatchDto extends CreateBatchDto {}
export class JournalWriteDto extends createZodDto(journalWrite) {}
export class PublishBatchDto extends createZodDto(z.strictObject({})) {}
export class ArtisanBatchQueryDto extends createZodDto(z.strictObject({
  status: batchStatus.optional(), search: z.string().trim().max(200).optional(),
})) {}
export class AdminBatchQueryDto extends createZodDto(z.strictObject({
  workshop_id: positiveId.optional(), status: batchStatus.optional(), search: z.string().trim().max(200).optional(), ...paginationQuery.shape,
})) {}
export class JournalQueryDto extends createZodDto(z.strictObject({
  ...paginationQuery.shape,
  sort_by: z.literal('performed_at').optional(),
})) {}
export class HistoryQueryDto extends createZodDto(paginationQuery) {}
export class PublicTraceQueryDto extends createZodDto(paginationQuery) {}

export { positiveId, queryInteger };
