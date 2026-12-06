import type { Provider } from '@nestjs/common';
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from '../../../common/application/ports/transaction-runner';
import {
  WORKSHOP_CONTRACT,
  type IWorkshopContract,
} from '../../workshops/public/contracts/workshop.contract';
import { IdempotencyCleanupScheduler } from '../adapters/jobs/idempotency-cleanup.scheduler';
import {
  PrismaAllocationRepository,
  PrismaIdempotencyRecordRepository,
  PrismaQuoteRepository,
  PrismaQuoteRequestRepository,
  PrismaRequestRecipientRepository,
  PrismaTradingReadQueries,
  TRADING_PERSISTENCE_PROVIDERS,
} from '../adapters/persistence/repositories';
import {
  TRADING_READ_QUERIES,
  type ITradingReadQueries,
} from '../application/ports/queries/trading-read.queries.port';
import {
  ALLOCATION_REPOSITORY,
  IDEMPOTENCY_RECORD_REPOSITORY,
  QUOTE_REPOSITORY,
  QUOTE_REQUEST_REPOSITORY,
  REQUEST_RECIPIENT_REPOSITORY,
  type IAllocationRepository,
  type IIdempotencyRecordRepository,
  type IQuoteRepository,
  type IQuoteRequestRepository,
  type IRequestRecipientRepository,
} from '../application/ports/repositories/trading-repositories.port';
import {
  FulfillmentService,
  IdempotencyCleanupService,
  QuotationService,
  QuoteRequestService,
  TradingAcceptanceService,
  TradingIdempotencyService,
} from '../application/services';
import { computeCanonicalFingerprint } from '../domain/utilities';
import { TRADING_CONTRACT } from '../public/contracts/trading.contract';

export const TRADING_CORE_PROVIDERS: Provider[] = [
  ...TRADING_PERSISTENCE_PROVIDERS,
  {
    provide: TradingIdempotencyService,
    useFactory: (
      idempotencyRepo: IIdempotencyRecordRepository,
      txRunner: TransactionRunner,
      quoteRequestRepo: IQuoteRequestRepository,
      allocationRepo: IAllocationRepository,
      quoteRepo: IQuoteRepository,
      recipientRepo: IRequestRecipientRepository,
    ) => {
      return new TradingIdempotencyService(
        idempotencyRepo,
        txRunner,
        computeCanonicalFingerprint,
        {
          quoteRequestRepo,
          allocationRepo,
          quoteRepo,
          recipientRepo,
        },
      );
    },
    inject: [
      IDEMPOTENCY_RECORD_REPOSITORY,
      TRANSACTION_RUNNER,
      QUOTE_REQUEST_REPOSITORY,
      ALLOCATION_REPOSITORY,
      QUOTE_REPOSITORY,
      REQUEST_RECIPIENT_REPOSITORY,
    ],
  },
  {
    provide: IdempotencyCleanupService,
    useFactory: (
      idempotencyRepo: IIdempotencyRecordRepository,
      txRunner: TransactionRunner,
    ) => {
      return new IdempotencyCleanupService(idempotencyRepo, txRunner);
    },
    inject: [IDEMPOTENCY_RECORD_REPOSITORY, TRANSACTION_RUNNER],
  },
  IdempotencyCleanupScheduler,
  {
    provide: QuoteRequestService,
    useFactory: (
      txRunner: TransactionRunner,
      quoteRequestRepo: IQuoteRequestRepository,
      recipientRepo: IRequestRecipientRepository,
      allocationRepo: IAllocationRepository,
      readQueries: ITradingReadQueries,
    ) => {
      return new QuoteRequestService(
        txRunner,
        quoteRequestRepo,
        recipientRepo,
        allocationRepo,
        readQueries,
      );
    },
    inject: [
      TRANSACTION_RUNNER,
      QUOTE_REQUEST_REPOSITORY,
      REQUEST_RECIPIENT_REPOSITORY,
      ALLOCATION_REPOSITORY,
      TRADING_READ_QUERIES,
    ],
  },
  {
    provide: QuotationService,
    useFactory: (
      txRunner: TransactionRunner,
      quoteRequestRepo: IQuoteRequestRepository,
      recipientRepo: IRequestRecipientRepository,
      quoteRepo: IQuoteRepository,
      readQueries: ITradingReadQueries,
      workshopContract?: IWorkshopContract,
    ) => {
      return new QuotationService(
        txRunner,
        quoteRequestRepo,
        recipientRepo,
        quoteRepo,
        readQueries,
        workshopContract,
      );
    },
    inject: [
      TRANSACTION_RUNNER,
      QUOTE_REQUEST_REPOSITORY,
      REQUEST_RECIPIENT_REPOSITORY,
      QUOTE_REPOSITORY,
      TRADING_READ_QUERIES,
      { token: WORKSHOP_CONTRACT, optional: true },
    ],
  },
  {
    provide: FulfillmentService,
    useFactory: (
      txRunner: TransactionRunner,
      quoteRequestRepo: IQuoteRequestRepository,
      allocationRepo: IAllocationRepository,
      readQueries: ITradingReadQueries,
      workshopContract?: IWorkshopContract,
    ) => {
      return new FulfillmentService(
        txRunner,
        quoteRequestRepo,
        allocationRepo,
        readQueries,
        workshopContract,
      );
    },
    inject: [
      TRANSACTION_RUNNER,
      QUOTE_REQUEST_REPOSITORY,
      ALLOCATION_REPOSITORY,
      TRADING_READ_QUERIES,
      { token: WORKSHOP_CONTRACT, optional: true },
    ],
  },
  {
    provide: TradingAcceptanceService,
    useFactory: (
      quoteRequestRepo: IQuoteRequestRepository,
      recipientRepo: IRequestRecipientRepository,
      quoteRepo: IQuoteRepository,
      allocationRepo: IAllocationRepository,
      idempotencyRepo: IIdempotencyRecordRepository,
      workshopContract?: IWorkshopContract,
      idempotencyService?: TradingIdempotencyService,
    ) => {
      return new TradingAcceptanceService(
        quoteRequestRepo,
        recipientRepo,
        quoteRepo,
        allocationRepo,
        idempotencyRepo,
        workshopContract,
        idempotencyService,
      );
    },
    inject: [
      QUOTE_REQUEST_REPOSITORY,
      REQUEST_RECIPIENT_REPOSITORY,
      QUOTE_REPOSITORY,
      ALLOCATION_REPOSITORY,
      IDEMPOTENCY_RECORD_REPOSITORY,
      { token: WORKSHOP_CONTRACT, optional: true },
      { token: TradingIdempotencyService, optional: true },
    ],
  },
  {
    provide: TRADING_CONTRACT,
    useExisting: TradingAcceptanceService,
  },
];

export const TRADING_CORE_EXPORTS = [
  TradingIdempotencyService,
  IdempotencyCleanupService,
  IdempotencyCleanupScheduler,
  QuoteRequestService,
  QuotationService,
  FulfillmentService,
  TradingAcceptanceService,
  TRADING_CONTRACT,
  QUOTE_REQUEST_REPOSITORY,
  REQUEST_RECIPIENT_REPOSITORY,
  QUOTE_REPOSITORY,
  ALLOCATION_REPOSITORY,
  IDEMPOTENCY_RECORD_REPOSITORY,
  TRADING_READ_QUERIES,
  PrismaQuoteRequestRepository,
  PrismaRequestRecipientRepository,
  PrismaQuoteRepository,
  PrismaAllocationRepository,
  PrismaIdempotencyRecordRepository,
  PrismaTradingReadQueries,
];
