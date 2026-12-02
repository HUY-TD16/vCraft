import { z } from 'zod';
import {
  createZodDto,
  paginationQuery,
} from '../../../../../common/http/pipes/global-validation.pipe';
import { MAX_DECLINE_REASON_LENGTH } from '../../../domain/entities/quote-request.entity';
import { MAX_WITHDRAW_REASON_LENGTH } from '../../../domain/entities/quote.entity';
import {
  MAX_INT32,
  MAX_UNIT_PRICE,
  positiveBigIntIdSchema,
  positiveVersionSchema,
} from './shared.schemas';

export const declineQuoteRequestSchema = z.strictObject({
  expected_recipient_version: positiveVersionSchema,
  decline_reason: z
    .string()
    .trim()
    .max(MAX_DECLINE_REASON_LENGTH)
    .nullable()
    .optional(),
});
export class DeclineQuoteRequestDto extends createZodDto(
  declineQuoteRequestSchema,
) {}

export const submitQuoteSchema = z.strictObject({
  expected_recipient_version: positiveVersionSchema,
  expected_quote_version: positiveVersionSchema.nullable(),
  unit_price: z.int().min(1).max(MAX_UNIT_PRICE),
  max_quantity: z.int().min(1).max(MAX_INT32),
  bid_accept_deadline: z.string().datetime({ offset: true }),
  committed_delivery_at: z.string().datetime({ offset: true }),
});
export class SubmitQuoteDto extends createZodDto(submitQuoteSchema) {}

export const withdrawQuoteSchema = z.strictObject({
  expected_recipient_version: positiveVersionSchema,
  expected_quote_version: positiveVersionSchema,
  withdraw_reason: z.string().trim().min(1).max(MAX_WITHDRAW_REASON_LENGTH),
});
export class WithdrawQuoteDto extends createZodDto(withdrawQuoteSchema) {}

export const acceptQuoteSchema = z.strictObject({
  quote_id: positiveBigIntIdSchema,
  expected_request_version: positiveVersionSchema,
  expected_quote_version: positiveVersionSchema,
});
export class AcceptQuoteDto extends createZodDto(acceptQuoteSchema) {}

export const listQuoteRequestQuotesSchema = paginationQuery;
export class ListQuoteRequestQuotesQueryDto extends createZodDto(
  listQuoteRequestQuotesSchema,
) {}

export const getRecipientResponseHistoryQuerySchema = paginationQuery;
export class GetRecipientResponseHistoryQueryDto extends createZodDto(
  getRecipientResponseHistoryQuerySchema,
) {}
