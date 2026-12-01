import type {
  Prisma,
  QuoteRequest as PrismaQuoteRequest,
} from '../../../../../generated/prisma/client';
import {
  DELIVERY_MODES,
  QuoteRequest,
  REQUEST_STATUSES,
  REQUEST_UNITS,
} from '../../../domain';
import {
  assertEnumValue,
  bigintToId,
  idToBigInt,
  nullableBigintToId,
  nullableEnumValue,
  nullableIdToBigInt,
  optionalIdToBigInt,
} from './shared-persistence.mapper';

export class QuoteRequestMapper {
  static toDomain(row: PrismaQuoteRequest): QuoteRequest {
    return QuoteRequest.reconstitute({
      id: bigintToId(row.id, 'quote_request.id'),
      buyer_id: bigintToId(row.buyer_id, 'quote_request.buyer_id'),
      category_id: nullableBigintToId(
        row.category_id,
        'quote_request.category_id',
      ),
      spec: row.spec ?? null,
      quantity: row.quantity ?? null,
      unit: nullableEnumValue(row.unit, REQUEST_UNITS, 'quote_request.unit'),
      unit_set_description: row.unit_set_description ?? null,
      status: assertEnumValue(
        row.status,
        REQUEST_STATUSES,
        'quote_request.status',
      ),
      delivery_mode: nullableEnumValue(
        row.delivery_mode,
        DELIVERY_MODES,
        'quote_request.delivery_mode',
      ),
      delivery_region: row.delivery_region ?? null,
      delivery_address: row.delivery_address ?? null,
      recipient_name: row.recipient_name ?? null,
      recipient_phone: row.recipient_phone ?? null,
      bidding_deadline: row.bidding_deadline ?? null,
      delivery_deadline: row.delivery_deadline ?? null,
      bidding_closed_at: row.bidding_closed_at ?? null,
      version: row.version,
      cancelled_at: row.cancelled_at ?? null,
      cancelled_by: nullableBigintToId(
        row.cancelled_by,
        'quote_request.cancelled_by',
      ),
      cancel_reason: row.cancel_reason ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }

  static toPrismaCreateInput(
    entity: QuoteRequest,
    includeId: boolean = true,
  ): Prisma.QuoteRequestUncheckedCreateInput {
    return {
      ...(includeId
        ? { id: optionalIdToBigInt(entity.id, 'quote_request.id') }
        : {}),
      buyer_id: idToBigInt(entity.buyer_id, 'quote_request.buyer_id'),
      category_id: nullableIdToBigInt(
        entity.category_id,
        'quote_request.category_id',
      ),
      spec: entity.spec,
      quantity: entity.quantity,
      unit: entity.unit,
      unit_set_description: entity.unit_set_description,
      status: entity.status,
      delivery_mode: entity.delivery_mode,
      delivery_region: entity.delivery_region,
      delivery_address: entity.delivery_address,
      recipient_name: entity.recipient_name,
      recipient_phone: entity.recipient_phone,
      bidding_deadline: entity.bidding_deadline,
      delivery_deadline: entity.delivery_deadline,
      bidding_closed_at: entity.bidding_closed_at,
      version: entity.version,
      cancelled_at: entity.cancelled_at,
      cancelled_by: nullableIdToBigInt(
        entity.cancelled_by,
        'quote_request.cancelled_by',
      ),
      cancel_reason: entity.cancel_reason,
      created_at: entity.created_at,
      updated_at: entity.updated_at,
    };
  }

  static toPrismaUpdateInput(
    entity: QuoteRequest,
  ): Prisma.QuoteRequestUncheckedUpdateManyInput {
    return {
      category_id: nullableIdToBigInt(
        entity.category_id,
        'quote_request.category_id',
      ),
      spec: entity.spec,
      quantity: entity.quantity,
      unit: entity.unit,
      unit_set_description: entity.unit_set_description,
      status: entity.status,
      delivery_mode: entity.delivery_mode,
      delivery_region: entity.delivery_region,
      delivery_address: entity.delivery_address,
      recipient_name: entity.recipient_name,
      recipient_phone: entity.recipient_phone,
      bidding_deadline: entity.bidding_deadline,
      delivery_deadline: entity.delivery_deadline,
      bidding_closed_at: entity.bidding_closed_at,
      version: entity.version,
      cancelled_at: entity.cancelled_at,
      cancelled_by: nullableIdToBigInt(
        entity.cancelled_by,
        'quote_request.cancelled_by',
      ),
      cancel_reason: entity.cancel_reason,
      updated_at: entity.updated_at,
    };
  }
}
