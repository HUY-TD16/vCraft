import { z } from 'zod';
import {
  createZodDto,
  paginationQuery,
} from '../../../../../common/http/pipes/global-validation.pipe';
import {
  MAX_ADMIN_HANDOVER_TEXT_LENGTH,
  MAX_DELIVERY_NOTE_LENGTH,
} from '../../../domain/entities/allocation.entity';
import { MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH } from '../../../domain/entities/quote-request.entity';
import { ALLOCATION_STATUSES } from '../../../domain/value-objects/trading-enums';
import {
  MAX_INT32,
  positiveBigIntIdSchema,
  positiveVersionSchema,
} from './shared.schemas';

export const listQuoteRequestAllocationsSchema = paginationQuery.extend({
  status: z.enum(ALLOCATION_STATUSES).optional(),
});
export class ListQuoteRequestAllocationsQueryDto extends createZodDto(
  listQuoteRequestAllocationsSchema,
) {}

export const listArtisanAllocationsSchema = paginationQuery.extend({
  status: z.enum(ALLOCATION_STATUSES).optional(),
  delivery_deadline: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'delivery_deadline must be a valid date or date-time string.',
    })
    .optional(),
  committed_delivery_at: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'committed_delivery_at must be a valid date or date-time string.',
    })
    .optional(),
  request_id: positiveBigIntIdSchema.optional(),
});
export class ListArtisanAllocationsQueryDto extends createZodDto(
  listArtisanAllocationsSchema,
) {}

export const getAllocationHistorySchema = paginationQuery;
export const getAllocationHistoryQuerySchema = getAllocationHistorySchema;
export class GetAllocationHistoryQueryDto extends createZodDto(
  getAllocationHistorySchema,
) {}

export const getAllocationBatchesSchema = paginationQuery;
export const getAllocationBatchesQuerySchema = getAllocationBatchesSchema;
export class GetAllocationBatchesQueryDto extends createZodDto(
  getAllocationBatchesSchema,
) {}

export const startAllocationSchema = z.strictObject({
  expected_allocation_version: positiveVersionSchema,
});
export class StartAllocationDto extends createZodDto(startAllocationSchema) {}

export const linkBatchItemSchema = z.strictObject({
  batch_id: positiveBigIntIdSchema,
  linked_quantity: z.int().min(1).max(MAX_INT32),
});

export const linkAllocationBatchesSchema = z.strictObject({
  expected_allocation_version: positiveVersionSchema,
  links: z.array(linkBatchItemSchema).max(100),
});
export const linkBatchesSchema = linkAllocationBatchesSchema;
export class LinkAllocationBatchesDto extends createZodDto(
  linkAllocationBatchesSchema,
) {}
export { LinkAllocationBatchesDto as LinkBatchesDto };

export const handoverAllocationSchema = z.strictObject({
  expected_allocation_version: positiveVersionSchema,
  delivery_note: z
    .string()
    .trim()
    .max(MAX_DELIVERY_NOTE_LENGTH)
    .nullable()
    .optional(),
});
export const recordArtisanHandoverSchema = handoverAllocationSchema;
export class HandoverAllocationDto extends createZodDto(
  handoverAllocationSchema,
) {}
export { HandoverAllocationDto as RecordArtisanHandoverDto };

export const handoverAllocationByAdminSchema = z.strictObject({
  expected_allocation_version: positiveVersionSchema,
  reason: z.string().trim().min(1).max(MAX_ADMIN_HANDOVER_TEXT_LENGTH),
  evidence: z.string().trim().min(1).max(MAX_ADMIN_HANDOVER_TEXT_LENGTH),
  actual_handover_at: z.string().datetime({ offset: true }),
});
export const recordAdminHandoverSchema = handoverAllocationByAdminSchema;
export class HandoverAllocationByAdminDto extends createZodDto(
  handoverAllocationByAdminSchema,
) {}
export { HandoverAllocationByAdminDto as RecordAdminHandoverDto };

export const confirmDeliverySchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
});
export class ConfirmDeliveryDto extends createZodDto(confirmDeliverySchema) {}

export const confirmDeliveryByAdminSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
  reason: z.string().trim().min(1).max(MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH),
  evidence: z.string().trim().min(1).max(MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH),
});
export class ConfirmDeliveryByAdminDto extends createZodDto(
  confirmDeliveryByAdminSchema,
) {}
