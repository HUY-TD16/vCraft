import type { Provider } from '@nestjs/common';
import { TRADING_READ_QUERIES } from '../../../application/ports/queries/trading-read.queries.port';
import {
  ALLOCATION_REPOSITORY,
  IDEMPOTENCY_RECORD_REPOSITORY,
  QUOTE_REPOSITORY,
  QUOTE_REQUEST_REPOSITORY,
  REQUEST_RECIPIENT_REPOSITORY,
} from '../../../application/ports/repositories/trading-repositories.port';
import { PrismaTradingReadQueries } from '../queries/trading-read.queries';
import { PrismaAllocationRepository } from './allocation.repository';
import { PrismaIdempotencyRecordRepository } from './idempotency-record.repository';
import { PrismaQuoteRequestRepository } from './quote-request.repository';
import { PrismaQuoteRepository } from './quote.repository';
import { PrismaRequestRecipientRepository } from './request-recipient.repository';

export * from './quote-request.repository';
export * from './request-recipient.repository';
export * from './quote.repository';
export * from './allocation.repository';
export * from './idempotency-record.repository';
export { PrismaTradingReadQueries };

export const TRADING_PERSISTENCE_PROVIDERS: readonly Provider[] = [
  PrismaQuoteRequestRepository,
  {
    provide: QUOTE_REQUEST_REPOSITORY,
    useExisting: PrismaQuoteRequestRepository,
  },
  PrismaRequestRecipientRepository,
  {
    provide: REQUEST_RECIPIENT_REPOSITORY,
    useExisting: PrismaRequestRecipientRepository,
  },
  PrismaQuoteRepository,
  {
    provide: QUOTE_REPOSITORY,
    useExisting: PrismaQuoteRepository,
  },
  PrismaAllocationRepository,
  {
    provide: ALLOCATION_REPOSITORY,
    useExisting: PrismaAllocationRepository,
  },
  PrismaIdempotencyRecordRepository,
  {
    provide: IDEMPOTENCY_RECORD_REPOSITORY,
    useExisting: PrismaIdempotencyRecordRepository,
  },
  PrismaTradingReadQueries,
  {
    provide: TRADING_READ_QUERIES,
    useExisting: PrismaTradingReadQueries,
  },
];
