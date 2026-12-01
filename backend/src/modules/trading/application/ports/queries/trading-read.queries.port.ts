import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import type {
  AllocationBatchDto,
  AllocationEventDto,
  ContactEventDto,
  RecipientEventDto,
  RequestEventDto,
} from '../../dtos/trading-persistence.dtos';

export const TRADING_READ_QUERIES = Symbol('TRADING_READ_QUERIES');

export interface FindStatusLogEventsInput {
  readonly requestId: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface FindStatusLogEventsResult {
  readonly rows: readonly RequestEventDto[];
  readonly totalRecords: number;
}

export interface FindContactEventsInput {
  readonly requestId: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface FindContactEventsResult {
  readonly rows: readonly ContactEventDto[];
  readonly totalRecords: number;
}

export interface FindRecipientResponseEventsInput {
  readonly recipientId: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface FindRecipientResponseEventsResult {
  readonly rows: readonly RecipientEventDto[];
  readonly totalRecords: number;
}

export interface FindAllocationLogEventsInput {
  readonly allocationId: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface FindAllocationLogEventsResult {
  readonly rows: readonly AllocationEventDto[];
  readonly totalRecords: number;
}

export interface FindAllocationBatchesInput {
  readonly allocationId: Id;
  readonly page?: number;
  readonly limit?: number;
}

export interface FindAllocationBatchesResult {
  readonly rows: readonly AllocationBatchDto[];
  readonly totalRecords: number;
}

export interface ITradingReadQueries {
  findStatusEvents(
    input: FindStatusLogEventsInput,
    tx?: TransactionContext,
  ): Promise<FindStatusLogEventsResult>;
  findContactEvents(
    input: FindContactEventsInput,
    tx?: TransactionContext,
  ): Promise<FindContactEventsResult>;
  findRecipientResponseEvents(
    input: FindRecipientResponseEventsInput,
    tx?: TransactionContext,
  ): Promise<FindRecipientResponseEventsResult>;
  findAllocationEvents(
    input: FindAllocationLogEventsInput,
    tx?: TransactionContext,
  ): Promise<FindAllocationLogEventsResult>;
  findAllocationBatches(
    input: FindAllocationBatchesInput,
    tx?: TransactionContext,
  ): Promise<FindAllocationBatchesResult>;
}
