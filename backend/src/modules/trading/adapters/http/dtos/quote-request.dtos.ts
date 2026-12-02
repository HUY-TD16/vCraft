import { z } from 'zod';
import {
  createZodDto,
  paginationQuery,
  queryBoolean,
} from '../../../../../common/http/pipes/global-validation.pipe';
import { MAX_CANCEL_REASON_LENGTH } from '../../../domain/entities/quote-request.entity';
import {
  DELIVERY_MODES,
  RECIPIENT_RESPONSE_STATUSES,
  REQUEST_UNITS,
} from '../../../domain/value-objects/trading-enums';
import {
  MAX_INT32,
  positiveBigIntIdSchema,
  positiveVersionSchema,
} from './shared.schemas';

const draftQuoteRequestBodyFields = {
  category_id: positiveBigIntIdSchema.nullable().optional(),
  spec: z.string().trim().max(10_000).nullable().optional(),
  quantity: z.int().positive().max(MAX_INT32).nullable().optional(),
  unit: z.enum(REQUEST_UNITS).nullable().optional(),
  unit_set_description: z.string().trim().max(10_000).nullable().optional(),
  delivery_mode: z.enum(DELIVERY_MODES).nullable().optional(),
  delivery_region: z.string().trim().max(200).nullable().optional(),
  delivery_address: z.string().trim().max(10_000).nullable().optional(),
  recipient_name: z.string().trim().max(200).nullable().optional(),
  recipient_phone: z.string().trim().max(20).nullable().optional(),
  bidding_deadline: z.string().datetime({ offset: true }).nullable().optional(),
  delivery_deadline: z.string().datetime({ offset: true }).nullable().optional(),
};

export const createDraftQuoteRequestSchema = z.strictObject(
  draftQuoteRequestBodyFields,
);
export class CreateDraftQuoteRequestDto extends createZodDto(
  createDraftQuoteRequestSchema,
) {}

export const updateDraftQuoteRequestSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
  ...draftQuoteRequestBodyFields,
});
export class UpdateDraftQuoteRequestDto extends createZodDto(
  updateDraftQuoteRequestSchema,
) {}

export const deleteDraftQuoteRequestSchema = z.strictObject({
  expected_request_version: positiveVersionSchema.optional(),
});
export class DeleteDraftQuoteRequestDto extends createZodDto(
  deleteDraftQuoteRequestSchema,
) {}

export const copyQuoteRequestSchema = z.strictObject({});
export class CopyQuoteRequestDto extends createZodDto(
  copyQuoteRequestSchema,
) {}

export const updateRecipientContactSchema = z
  .strictObject({
    expected_request_version: positiveVersionSchema,
    recipient_name: z.string().trim().min(1).max(200).optional(),
    recipient_phone: z.string().trim().min(1).max(20).optional(),
  })
  .refine(
    (data) =>
      data.recipient_name !== undefined || data.recipient_phone !== undefined,
    {
      message:
        'At least one of recipient_name or recipient_phone must be provided.',
      path: ['recipient_name'],
    },
  );
export class UpdateRecipientContactDto extends createZodDto(
  updateRecipientContactSchema,
) {}

export const closeBiddingSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
});
export class CloseBiddingDto extends createZodDto(closeBiddingSchema) {}

export const sendQuoteRequestSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
});
export class SendQuoteRequestDto extends createZodDto(
  sendQuoteRequestSchema,
) {}

export const cancelQuoteRequestSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
  cancel_reason: z
    .string()
    .trim()
    .max(MAX_CANCEL_REASON_LENGTH)
    .nullable()
    .optional(),
});
export class CancelQuoteRequestDto extends createZodDto(
  cancelQuoteRequestSchema,
) {}

export const cancelQuoteRequestByAdminSchema = z.strictObject({
  expected_request_version: positiveVersionSchema,
  cancel_reason: z.string().trim().min(1).max(MAX_CANCEL_REASON_LENGTH),
  goods_handling_note: z.string().trim().min(1).max(MAX_CANCEL_REASON_LENGTH),
});
export class CancelQuoteRequestByAdminDto extends createZodDto(
  cancelQuoteRequestByAdminSchema,
) {}

export const BUYER_QUOTE_REQUEST_STATUS_FILTER = [
  'draft',
  'bidding',
  'accepted',
  'in_production',
  'delivered',
  'cancelled',
  'draft_request',
  'sent_to_artisans',
  'artisans_bidding',
  'buyer_accepted',
] as const;
export type BuyerQuoteRequestStatusFilter =
  (typeof BUYER_QUOTE_REQUEST_STATUS_FILTER)[number];

export const BUYER_QUOTE_REQUEST_SORT_FIELDS = [
  'created_at',
  'updated_at',
  'bidding_deadline',
  'delivery_deadline',
  'quantity',
  'id',
] as const;
export type BuyerQuoteRequestSortField =
  (typeof BUYER_QUOTE_REQUEST_SORT_FIELDS)[number];

export const listBuyerQuoteRequestsSchema = paginationQuery.extend({
  status: z.enum(BUYER_QUOTE_REQUEST_STATUS_FILTER).optional(),
  sort_by: z.enum(BUYER_QUOTE_REQUEST_SORT_FIELDS).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
  cancelled: queryBoolean.optional(),
});
export class ListBuyerQuoteRequestsQueryDto extends createZodDto(
  listBuyerQuoteRequestsSchema,
) {}

export const ARTISAN_QUOTE_REQUEST_STATUS_FILTER = [
  'bidding',
  'accepted',
  'in_production',
  'delivered',
  'cancelled',
  'draft_request',
  'sent_to_artisans',
  'artisans_bidding',
  'buyer_accepted',
] as const;
export type ArtisanQuoteRequestStatusFilter =
  (typeof ARTISAN_QUOTE_REQUEST_STATUS_FILTER)[number];

export const ARTISAN_RESPONSE_STATUS_FILTER =
  RECIPIENT_RESPONSE_STATUSES;
export type ArtisanResponseStatusFilter =
  (typeof ARTISAN_RESPONSE_STATUS_FILTER)[number];

export const ARTISAN_QUOTE_REQUEST_SORT_FIELDS = [
  'created_at',
  'bidding_deadline',
  'delivery_deadline',
  'quantity',
  'id',
] as const;
export type ArtisanQuoteRequestSortField =
  (typeof ARTISAN_QUOTE_REQUEST_SORT_FIELDS)[number];

export const listArtisanQuoteRequestsSchema = paginationQuery.extend({
  status: z.enum(ARTISAN_QUOTE_REQUEST_STATUS_FILTER).optional(),
  response_status: z.enum(ARTISAN_RESPONSE_STATUS_FILTER).optional(),
  sort_by: z.enum(ARTISAN_QUOTE_REQUEST_SORT_FIELDS).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
});
export class ListArtisanQuoteRequestsQueryDto extends createZodDto(
  listArtisanQuoteRequestsSchema,
) {}

export const ADMIN_QUOTE_REQUEST_STATUS_FILTER =
  BUYER_QUOTE_REQUEST_STATUS_FILTER;
export type AdminQuoteRequestStatusFilter = BuyerQuoteRequestStatusFilter;

export const ADMIN_QUOTE_REQUEST_SORT_FIELDS =
  BUYER_QUOTE_REQUEST_SORT_FIELDS;
export type AdminQuoteRequestSortField = BuyerQuoteRequestSortField;

export const listAdminQuoteRequestsSchema = paginationQuery.extend({
  status: z.enum(ADMIN_QUOTE_REQUEST_STATUS_FILTER).optional(),
  cancelled: queryBoolean.optional(),
  buyer_id: positiveBigIntIdSchema.optional(),
  category_id: positiveBigIntIdSchema.optional(),
  sort_by: z.enum(ADMIN_QUOTE_REQUEST_SORT_FIELDS).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
});
export class ListAdminQuoteRequestsQueryDto extends createZodDto(
  listAdminQuoteRequestsSchema,
) {}

export const listQuoteRequestRecipientsSchema = paginationQuery.extend({
  response_status: z.enum(RECIPIENT_RESPONSE_STATUSES).optional(),
});
export class ListQuoteRequestRecipientsQueryDto extends createZodDto(
  listQuoteRequestRecipientsSchema,
) {}

export const getQuoteRequestContactHistorySchema = paginationQuery;
export class GetQuoteRequestContactHistoryQueryDto extends createZodDto(
  getQuoteRequestContactHistorySchema,
) {}

export const getQuoteRequestHistorySchema = paginationQuery;
export class GetQuoteRequestHistoryQueryDto extends createZodDto(
  getQuoteRequestHistorySchema,
) {}
