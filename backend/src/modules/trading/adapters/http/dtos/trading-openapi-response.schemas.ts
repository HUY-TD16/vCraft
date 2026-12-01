import { z } from 'zod';
import { createZodDto } from '../../../../../common/http/pipes/global-validation.pipe';
import {
  ALLOCATION_LOG_EVENT_TYPES,
  ALLOCATION_STATUSES,
  COORDINATION_STATES,
  DELIVERY_MODES,
  INELIGIBLE_QUOTE_REASONS,
  QUOTE_STATUSES,
  RECIPIENT_EVENT_TYPES,
  RECIPIENT_RESPONSE_STATUSES,
  REQUEST_STATUSES,
  REQUEST_UNITS,
  STATUS_LOG_EVENT_TYPES,
} from '../../../domain/value-objects/trading-enums';
import { MAX_INT32, MAX_UNIT_PRICE } from './shared.schemas';

export const positiveIdResponseSchema = z.string().regex(/^[1-9][0-9]*$/);

export const versionResponseSchema = z.int().min(1).max(MAX_INT32);

export const actorRefResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  display_name: z.string().nullable(),
});

export const workshopRefResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  name: z.string(),
});

export const categoryRefDtoSchema = z.strictObject({
  id: positiveIdResponseSchema,
  name: z.string(),
});

export const requestCurrentStateResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  status: z.enum(REQUEST_STATUSES),
  version: versionResponseSchema,
  cancelled_at: z.string().nullable(),
});

export const recipientCurrentStateResponseSchema = z
  .strictObject({
    id: positiveIdResponseSchema,
    status: z.enum(RECIPIENT_RESPONSE_STATUSES),
    version: versionResponseSchema,
  })
  .nullable();

export const quoteCurrentStateResponseSchema = z
  .strictObject({
    id: positiveIdResponseSchema,
    status: z.enum(QUOTE_STATUSES),
    version: versionResponseSchema,
  })
  .nullable();

export const allocationCurrentStateResponseSchema = z
  .strictObject({
    id: positiveIdResponseSchema,
    status: z.enum(ALLOCATION_STATUSES),
    version: versionResponseSchema,
  })
  .nullable();

export const requestOperationResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  replayed: z.boolean(),
  committed_at: z.string(),
  current_state: z.strictObject({
    request: requestCurrentStateResponseSchema,
  }),
});

export const allocationOperationResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  replayed: z.boolean(),
  committed_at: z.string(),
  current_state: z.strictObject({
    request: requestCurrentStateResponseSchema,
    allocation: allocationCurrentStateResponseSchema,
  }),
});

export const recipientOperationResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  replayed: z.boolean(),
  committed_at: z.string(),
  current_state: z.strictObject({
    request: requestCurrentStateResponseSchema,
    recipient: recipientCurrentStateResponseSchema,
  }),
});

export const recipientAndQuoteOperationResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  replayed: z.boolean(),
  committed_at: z.string(),
  current_state: z.strictObject({
    request: requestCurrentStateResponseSchema,
    recipient: recipientCurrentStateResponseSchema,
    quote: quoteCurrentStateResponseSchema,
  }),
});

export const acceptQuoteOperationResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  replayed: z.boolean(),
  committed_at: z.string(),
  current_state: z.strictObject({
    request: requestCurrentStateResponseSchema,
    quote: quoteCurrentStateResponseSchema.optional(),
  }),
});

// Operation response aliases preserved for controller/OpenAPI compatibility
export const confirmDeliveryOperationResponseSchema =
  requestOperationResponseSchema;
export const confirmDeliveryByAdminOperationResponseSchema =
  requestOperationResponseSchema;
export const cancelQuoteRequestOperationResponseSchema =
  requestOperationResponseSchema;
export const cancelQuoteRequestByAdminOperationResponseSchema =
  requestOperationResponseSchema;
export const declineOperationResponseSchema = recipientOperationResponseSchema;
export const submitQuoteOperationResponseSchema =
  recipientAndQuoteOperationResponseSchema;
export const withdrawQuoteOperationResponseSchema =
  recipientAndQuoteOperationResponseSchema;
export const startAllocationOperationResponseSchema =
  allocationOperationResponseSchema;
export const handoverAllocationOperationResponseSchema =
  allocationOperationResponseSchema;
export const recordArtisanHandoverOperationResponseSchema =
  allocationOperationResponseSchema;
export const handoverAllocationByAdminOperationResponseSchema =
  allocationOperationResponseSchema;
export const recordAdminHandoverOperationResponseSchema =
  allocationOperationResponseSchema;
export const linkAllocationBatchesOperationResponseSchema =
  allocationOperationResponseSchema;
export const linkBatchesOperationResponseSchema =
  allocationOperationResponseSchema;

// Resource response schemas
export const buyerRequestDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  buyer_id: positiveIdResponseSchema,
  status: z.enum(REQUEST_STATUSES),
  version: versionResponseSchema,
  category: categoryRefDtoSchema.nullable(),
  spec: z.string().nullable(),
  quantity: z.int().min(1).max(MAX_INT32).nullable(),
  unit: z.enum(REQUEST_UNITS).nullable(),
  unit_set_description: z.string().nullable(),
  delivery_mode: z.enum(DELIVERY_MODES).nullable(),
  delivery_region: z.string().nullable(),
  delivery_address: z.string().nullable(),
  recipient_name: z.string().nullable(),
  recipient_phone: z.string().nullable(),
  bidding_deadline: z.string().nullable(),
  delivery_deadline: z.string().nullable(),
  bidding_closed_at: z.string().nullable(),
  is_bidding_open: z.boolean(),
  cancelled_at: z.string().nullable(),
  cancel_reason: z.string().nullable(),
  split_requested_at: z.string().nullable(),
  coordination_state: z.enum(COORDINATION_STATES).nullable(),
  no_valid_quotes: z.boolean(),
  nearest_accept_deadline: z.string().nullable(),
  delivery_confirmation: z
    .strictObject({
      performed_by: actorRefResponseSchema,
      performed_at: z.string(),
      is_admin_action: z.boolean(),
      reason: z.string().nullable(),
      evidence: z.string().nullable(),
    })
    .nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const buyerRequestSummarySchema = z.strictObject({
  id: z.string(),
  status: z.enum(REQUEST_STATUSES),
  version: z.number().int(),
  category: z.strictObject({ id: z.string(), name: z.string() }).nullable(),
  quantity: z.number().int().nullable(),
  unit: z.enum(REQUEST_UNITS).nullable(),
  bidding_deadline: z.string().datetime().nullable(),
  delivery_deadline: z.string().datetime().nullable(),
  is_bidding_open: z.boolean(),
  cancelled_at: z.string().datetime().nullable(),
  split_requested_at: z.string().datetime().nullable(),
  coordination_state: z.enum(COORDINATION_STATES).nullable(),
  no_valid_quotes: z.boolean(),
  nearest_accept_deadline: z.string().datetime().nullable(),
  created_at: z.string().datetime(),
});

export class BuyerRequestSummaryResponseDto extends createZodDto(
  buyerRequestSummarySchema,
) {}

export const buyerRequestSummaryResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  status: z.enum(REQUEST_STATUSES),
  version: versionResponseSchema,
  category: categoryRefDtoSchema.nullable(),
  quantity: z.int().min(1).max(MAX_INT32).nullable(),
  unit: z.enum(REQUEST_UNITS).nullable(),
  bidding_deadline: z.string().nullable(),
  delivery_deadline: z.string().nullable(),
  is_bidding_open: z.boolean(),
  cancelled_at: z.string().nullable(),
  split_requested_at: z.string().nullable(),
  coordination_state: z.enum(COORDINATION_STATES).nullable(),
  no_valid_quotes: z.boolean(),
  nearest_accept_deadline: z.string().nullable(),
  created_at: z.string(),
});

export const recipientDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  request_id: positiveIdResponseSchema,
  workshop: workshopRefResponseSchema,
  response_status: z.enum(RECIPIENT_RESPONSE_STATUSES),
  version: versionResponseSchema,
  sent_at: z.string(),
  responded_at: z.string().nullable(),
  decline_reason: z.string().nullable(),
  eligibility_labels: z.array(z.enum(INELIGIBLE_QUOTE_REASONS)),
});

export const quoteDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  request_id: positiveIdResponseSchema,
  workshop: workshopRefResponseSchema,
  unit_price: z.int().min(1).max(MAX_UNIT_PRICE),
  max_quantity: z.int().min(1).max(MAX_INT32),
  bid_accept_deadline: z.string(),
  committed_delivery_at: z.string(),
  status: z.enum(QUOTE_STATUSES),
  version: versionResponseSchema,
  withdraw_reason: z.string().nullable(),
  withdrawn_at: z.string().nullable(),
  is_eligible: z.boolean(),
  ineligible_reasons: z.array(z.enum(INELIGIBLE_QUOTE_REASONS)),
  created_at: z.string(),
  updated_at: z.string(),
});

export const quoteMutationDtoResponseSchema = z.strictObject({
  quote: quoteDtoResponseSchema,
  recipient: recipientDtoResponseSchema,
});

export const quoteSnapshotDtoResponseSchema = z.strictObject({
  unit_price: z.int().min(1).max(MAX_UNIT_PRICE),
  max_quantity: z.int().min(1).max(MAX_INT32),
  bid_accept_deadline: z.string(),
  committed_delivery_at: z.string(),
  status: z.enum(QUOTE_STATUSES),
  version: versionResponseSchema,
});

export const recipientEventDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  event_type: z.enum(RECIPIENT_EVENT_TYPES),
  prev_status: z.enum(RECIPIENT_RESPONSE_STATUSES),
  new_status: z.enum(RECIPIENT_RESPONSE_STATUSES),
  reason: z.string().nullable(),
  quote_snapshot: quoteSnapshotDtoResponseSchema.nullable(),
  performed_by: actorRefResponseSchema,
  created_at: z.string(),
});

export const invitedRequestDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  status: z.enum(REQUEST_STATUSES),
  version: versionResponseSchema,
  category: categoryRefDtoSchema.nullable(),
  spec: z.string().nullable(),
  quantity: z.int().min(1).max(MAX_INT32).nullable(),
  unit: z.enum(REQUEST_UNITS).nullable(),
  unit_set_description: z.string().nullable(),
  delivery_mode: z.enum(DELIVERY_MODES).nullable(),
  delivery_region: z.string().nullable(),
  bidding_deadline: z.string().nullable(),
  delivery_deadline: z.string().nullable(),
  bidding_closed_at: z.string().nullable(),
  is_bidding_open: z.boolean(),
  cancelled_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  own_recipient: recipientDtoResponseSchema,
  own_quote: quoteDtoResponseSchema.nullable(),
  own_allocation_id: positiveIdResponseSchema.optional(),
  recipient_name: z.string().nullable().optional(),
  recipient_phone: z.string().nullable().optional(),
  delivery_address: z.string().nullable().optional(),
});

export const contactEventDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  prev_recipient_name: z.string().nullable(),
  prev_recipient_phone: z.string().nullable(),
  new_recipient_name: z.string().nullable(),
  new_recipient_phone: z.string().nullable(),
  edited_by: actorRefResponseSchema,
  edited_at: z.string(),
  version: versionResponseSchema,
});

export const requestEventDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  event_type: z.enum(STATUS_LOG_EVENT_TYPES),
  prev_status: z.enum(REQUEST_STATUSES).nullable(),
  new_status: z.enum(REQUEST_STATUSES),
  performed_by: actorRefResponseSchema.nullable(),
  is_admin_action: z.boolean(),
  note: z.string().nullable(),
  evidence: z.string().nullable(),
  created_at: z.string(),
});

export const allocationDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  request_id: positiveIdResponseSchema,
  workshop: workshopRefResponseSchema,
  quote_id: positiveIdResponseSchema,
  quantity: z.int().min(1).max(MAX_INT32),
  unit_price: z.int().min(1).max(MAX_UNIT_PRICE),
  committed_delivery_at: z.string(),
  status: z.enum(ALLOCATION_STATUSES),
  version: versionResponseSchema,
  started_at: z.string().nullable(),
  started_by: actorRefResponseSchema.nullable(),
  handed_over_at: z.string().nullable(),
  handed_over_by: actorRefResponseSchema.nullable(),
  delivery_note: z.string().nullable(),
  admin_handed_over: z.boolean(),
  admin_handover_reason: z.string().nullable(),
  admin_delivery_evidence: z.string().nullable(),
  admin_handover_actual_at: z.string().nullable(),
  traceability_warning: z
    .enum(['NO_BATCH_LINK', 'INCOMPLETE_TRACEABILITY'])
    .nullable(),
});

export const allocationDetailDtoResponseSchema = z.strictObject({
  ...allocationDtoResponseSchema.shape,
  recipient_name: z.string().nullable(),
  recipient_phone: z.string().nullable(),
  delivery_address: z.string().nullable(),
});

export const acceptanceDtoResponseSchema = z.strictObject({
  request_id: positiveIdResponseSchema,
  request_status: z.enum(REQUEST_STATUSES),
  request_version: versionResponseSchema,
  allocations: z.array(allocationDtoResponseSchema),
});

export const allocationEventDtoResponseSchema = z.strictObject({
  id: positiveIdResponseSchema,
  event_type: z.enum(ALLOCATION_LOG_EVENT_TYPES),
  prev_status: z.enum(ALLOCATION_STATUSES).nullable(),
  new_status: z.enum(ALLOCATION_STATUSES),
  performed_by: actorRefResponseSchema.nullable(),
  created_at: z.string(),
  is_admin_action: z.boolean(),
  note: z.string().nullable(),
  evidence: z.string().nullable(),
});

export const allocationBatchDtoResponseSchema = z.strictObject({
  batch_id: positiveIdResponseSchema,
  batch_name: z.string().min(1),
  linked_quantity: z.number().int().min(1).max(MAX_INT32),
  is_trace_public: z.boolean(),
  trace_url: z.string().regex(/^\/api\/v1\/trace\/.+$/).nullable(),
  linked_at: z.string(),
});
