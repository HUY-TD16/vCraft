import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type {
  AuthenticatedActor,
  Id,
  TrustedActor,
} from '../../../../common/application/types/contract-types';
import type { OperationMetadata } from '../../../../common/application/types/operation-metadata';
import type {
  BuyerRequestDto,
  TradingCurrentStateDto,
} from '../../application/dtos/trading-persistence.dtos';
import type {
  AcceptanceCurrentStateDto,
  AcceptanceDto,
  AcceptanceOperationDto,
  AllocationDto,
} from '../dtos/acceptance.dto';

export const TRADING_CONTRACT = Symbol('TRADING_CONTRACT');

export interface AcceptanceInput {
  requestId: Id;
  expectedRequestVersion: number;
  actor: TrustedActor;
  quoteId: Id;
  expectedQuoteVersion: number;
}

export interface AcceptanceExecutionOptions {
  readonly expectedWorkshopId?: Id;
  readonly now?: Date;
}

export interface SendRequestContractInput {
  readonly actor: TrustedActor | AuthenticatedActor;
  readonly requestId: Id;
  readonly expectedRequestVersion: number;
  readonly now?: Date;
}

export interface SendRequestCommitInput extends SendRequestContractInput {
  readonly expectedCategoryId: Id;
  readonly eligibleWorkshopIds: readonly Id[];
  readonly assertEligibleWorkshops?: (
    categoryId: Id,
    workshopIds: readonly Id[],
    tx: TransactionContext,
  ) => Promise<void>;
}

export interface SendRequestContractResult {
  readonly id: Id;
  readonly status: string;
  readonly version: number;
  readonly cancelled_at: string | null;
  readonly request: BuyerRequestDto;
  readonly currentState: TradingCurrentStateDto;
}

export interface LinkBatchItemContractInput {
  readonly batch_id?: Id;
  readonly batchId?: Id;
  readonly linked_quantity?: number;
  readonly linkedQuantity?: number;
}

export interface LinkBatchesContractInput {
  readonly actor: TrustedActor | AuthenticatedActor;
  readonly allocationId: Id;
  readonly expectedAllocationVersion: number;
  readonly links: readonly LinkBatchItemContractInput[];
  readonly now?: Date;
}

export interface LinkBatchesPrepareResult {
  readonly allocationId: Id;
  readonly workshopId: Id;
  readonly batchIds: readonly Id[];
}

export interface VerifiedBatchSummary {
  readonly id: Id;
  readonly name: string;
  readonly status: 'draft' | 'published';
  readonly traceUrl: string | null;
  readonly workshopId?: Id;
  readonly workshop_id?: Id;
}

export interface LinkBatchesCommitInput extends LinkBatchesContractInput {
  readonly verifiedBatches: readonly VerifiedBatchSummary[];
}

export interface LinkBatchesContractResult {
  readonly allocation: AllocationDto;
  readonly currentState: TradingCurrentStateDto;
}

export interface ExecuteIdempotentContractInput<TResult> {
  readonly actor: TrustedActor | AuthenticatedActor;
  readonly idempotencyKey: string;
  readonly action: string;
  readonly objectType: 'QuoteRequest' | 'Allocation';
  readonly objectId: Id;
  readonly payload: unknown;
  readonly now?: Date;
  readonly execute: (
    tx: TransactionContext,
  ) => Promise<{ result: TResult; currentState: TradingCurrentStateDto }>;
}

export interface ExecuteIdempotentContractResult<TResult> {
  readonly data: TResult;
  readonly operation: OperationMetadata<TradingCurrentStateDto>;
  readonly replayed: boolean;
  readonly currentState: TradingCurrentStateDto;
}

export interface ITradingContract {
  findAcceptanceReplay(
    input: AcceptanceInput & {
      idempotencyKey: string;
    },
    tx: TransactionContext,
  ): Promise<{ data: AcceptanceDto; operation: AcceptanceOperationDto } | null>;
  prepareAcceptance(
    input: AcceptanceInput,
    tx: TransactionContext,
  ): Promise<{ workshopIds: Id[] }>;
  accept(
    input: AcceptanceInput & {
      idempotencyKey: string;
    },
    tx: TransactionContext,
    options?: AcceptanceExecutionOptions,
  ): Promise<{ data: AcceptanceDto; operation: AcceptanceOperationDto }>;
  executeAcceptance?(
    input: AcceptanceInput & AcceptanceExecutionOptions,
    tx: TransactionContext,
  ): Promise<{ data: AcceptanceDto; currentState: AcceptanceCurrentStateDto }>;
  prepareSendRequest?(
    input: SendRequestContractInput,
    tx: TransactionContext,
  ): Promise<{ readonly categoryId: Id }>;
  commitSendRequest?(
    input: SendRequestCommitInput,
    tx: TransactionContext,
  ): Promise<SendRequestContractResult>;
  prepareLinkBatches?(
    input: LinkBatchesContractInput,
    tx: TransactionContext,
  ): Promise<LinkBatchesPrepareResult>;
  commitLinkBatches?(
    input: LinkBatchesCommitInput,
    tx: TransactionContext,
  ): Promise<LinkBatchesContractResult>;
  executeIdempotent?<TResult>(
    input: ExecuteIdempotentContractInput<TResult>,
  ): Promise<ExecuteIdempotentContractResult<TResult>>;
}
