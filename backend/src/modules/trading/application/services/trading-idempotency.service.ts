import type {
  TransactionContext,
  TransactionRunner,
} from '../../../../common/application/ports/transaction-runner';
import type {
  AuthenticatedActor,
  Id,
  TrustedActor,
} from '../../../../common/application/types/contract-types';
import type { OperationMetadata } from '../../../../common/application/types/operation-metadata';
import type {
  CreateIdempotencyRecordInput,
  IdempotencyScopeKey,
  TradingCurrentStateDto,
} from '../dtos/trading-persistence.dtos';
import type {
  IAllocationRepository,
  IIdempotencyRecordRepository,
  IQuoteRepository,
  IQuoteRequestRepository,
  IRequestRecipientRepository,
} from '../ports/repositories/trading-repositories.port';
import {
  AllocationNotFoundError,
  EntityId,
  InvalidTradingInputError,
  QuoteRequestNotFoundError,
  TRADING_INVARIANTS,
  TradingIdempotencyPolicy,
  TradingPermissionDeniedError,
  isConcurrentRaceDomainError,
  isIdempotencyUniqueRaceError,
} from '../../domain';
import {
  computeCanonicalFingerprint,
  normalizeUuidV4,
} from '../../domain/utilities';

const DEFAULT_TTL_HOURS = 24;
const MAX_KEY_LENGTH = 128;

export interface TradingAuthorizedStateRepositories {
  readonly quoteRequestRepo: IQuoteRequestRepository;
  readonly allocationRepo: IAllocationRepository;
  readonly quoteRepo: IQuoteRepository;
  readonly recipientRepo: IRequestRecipientRepository;
}

export interface ExecuteWithIdempotencyInput<
  TResult,
  TState extends TradingCurrentStateDto = TradingCurrentStateDto,
> {
  /** Account ID of the actor initiating the mutation (accepts camelCase or snake_case) */
  readonly accountId?: Id;
  readonly account_id?: Id;

  /** Action name (e.g. 'accept_quote', 'cancel', 'confirm_delivery') */
  readonly action: string;

  /** Target domain entity type (e.g. 'QuoteRequest', 'Allocation') */
  readonly objectType?: string;
  readonly object_type?: string;

  /** Target domain entity ID */
  readonly objectId?: Id;
  readonly object_id?: Id;

  /** Client-provided UUID v4 idempotency key */
  readonly idempotencyKey?: string;
  readonly idempotency_key?: string;

  /** Raw request payload (body + expected versions) used to compute canonical SHA-256 fingerprint */
  readonly payload: unknown;

  /** Business mutation logic executed atomically within the transaction */
  readonly execute: (
    tx: TransactionContext,
  ) => Promise<{ result: TResult; currentState: TState }>;

  /** Query callback to fetch fresh state of the entity without executing business mutation */
  readonly getCurrentState: (tx: TransactionContext) => Promise<TState>;

  /** Optional parser/validator for cached JSON snapshot */
  readonly snapshotParser?: (raw: unknown) => TResult;

  /** Custom TTL duration in hours (defaults to 24) */
  readonly ttlHours?: number;

  /** Reference timestamp for creation and expiration (defaults to new Date()) */
  readonly now?: Date;
}

export interface ExecuteWithIdempotencyResult<
  TResult,
  TState extends TradingCurrentStateDto = TradingCurrentStateDto,
> {
  /** Result data DTO */
  readonly data: TResult;

  /** Result alias matching execute() return */
  readonly result: TResult;

  /** Standard operation metadata containing id, replayed flag, committed_at, and current_state */
  readonly operation: OperationMetadata<TState>;

  /** Whether this response was served from cached idempotency record (replayed) */
  readonly replayed: boolean;

  /** Fresh state of the entity */
  readonly currentState: TState;

  /** ID of the persisted IdempotencyRecord */
  readonly recordId: Id;
}

export interface ExecuteHttpMutationInput<TResult> {
  readonly actor: AuthenticatedActor | TrustedActor;
  readonly idempotencyKey: string;
  readonly action: string;
  readonly objectType: 'QuoteRequest' | 'Allocation';
  readonly objectId: Id;
  readonly payload: unknown;
  readonly quoteId?: Id;
  readonly ttlHours?: number;
  readonly now?: Date;
  readonly execute: (
    tx: TransactionContext,
  ) => Promise<{ result: TResult; currentState: TradingCurrentStateDto }>;
}

/**
 * Deep application module managing Idempotency lifecycle (BR-27, SEC-06, INV-05):
 * - Scoped idempotency verification (account_id, action, object_type, object_id, idempotency_key)
 * - Canonical SHA-256 fingerprint matching
 * - Atomic transactional execution with business mutations
 * - Single-transaction safe replay with ownership-filtered fresh current_state
 * - Concurrency race condition handling (IdempotencyUniqueRaceError / FOR UPDATE lock races)
 */
export class TradingIdempotencyService {
  constructor(
    private readonly idempotencyRepo: IIdempotencyRecordRepository,
    private readonly txRunner: TransactionRunner,
    private readonly fingerprintCalculator: (
      payload: unknown,
    ) => string = computeCanonicalFingerprint,
    private readonly stateRepos?: TradingAuthorizedStateRepositories,
  ) {}

  /**
   * Executes an HTTP trading mutation with strict idempotency and anti-IDOR replay resolution.
   */
  async executeHttpMutation<TResult>(
    input: ExecuteHttpMutationInput<TResult>,
  ): Promise<ExecuteWithIdempotencyResult<TResult, TradingCurrentStateDto>> {
    const normalizedKey = normalizeUuidV4(input.idempotencyKey);
    const objectId = EntityId.of(input.objectId, 'id').value;

    return this.executeWithIdempotency<TResult, TradingCurrentStateDto>({
      accountId: input.actor.accountId,
      action: input.action,
      objectType: input.objectType,
      objectId,
      idempotencyKey: normalizedKey,
      payload: input.payload ?? {},
      ttlHours: input.ttlHours,
      now: input.now,
      execute: input.execute,
      getCurrentState: (tx) =>
        this.resolveAuthorizedCurrentState(
          input.actor,
          {
            objectType: input.objectType,
            objectId,
            action: input.action,
            quoteId: input.quoteId,
          },
          tx,
        ),
    });
  }

  /**
   * Resolves fresh `current_state` inside `tx` with strict ownership / anti-IDOR checks (SEC-06).
   */
  async resolveAuthorizedCurrentState(
    actor: AuthenticatedActor | TrustedActor,
    target: {
      readonly objectType: 'QuoteRequest' | 'Allocation';
      readonly objectId: Id;
      readonly action?: string;
      readonly quoteId?: Id;
    },
    tx: TransactionContext,
  ): Promise<TradingCurrentStateDto> {
    if (!this.stateRepos) {
      throw new Error(
        'TradingAuthorizedStateRepositories is required to resolve authorized current_state.',
      );
    }

    const objectId = EntityId.of(target.objectId, 'object_id').value;

    if (target.objectType === 'QuoteRequest') {
      const request = await this.stateRepos.quoteRequestRepo.findById(
        objectId,
        tx,
      );
      if (!request) {
        if (target.action === 'delete_draft') {
          return {
            request: {
              id: objectId,
              status: 'draft_request',
              version: 0,
              cancelled_at: null,
            },
          };
        }
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

      if (actor.role === 'buyer') {
        if (request.buyer_id !== actor.accountId) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }
      } else if (actor.role === 'artisan') {
        if (!actor.workshopId) {
          throw new TradingPermissionDeniedError(
            'Artisan actor is not associated with any workshop.',
          );
        }
        const recipient =
          await this.stateRepos.recipientRepo.findByRequestAndWorkshop(
            request.id,
            actor.workshopId,
            tx,
          );
        if (!recipient) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }

        const isQuoteAction =
          target.action === 'submit_quote' ||
          target.action === 'withdraw_quote';

        const quote = isQuoteAction
          ? await this.stateRepos.quoteRepo.findByRequestAndWorkshop(
              request.id,
              actor.workshopId,
              tx,
            )
          : undefined;

        return {
          request: {
            id: request.id,
            status: request.status,
            version: request.version,
            cancelled_at: request.cancelled_at
              ? request.cancelled_at.toISOString()
              : null,
          },
          recipient: {
            id: recipient.id,
            status: recipient.response_status,
            version: recipient.version,
          },
          ...(isQuoteAction
            ? {
                quote: quote
                  ? {
                      id: quote.id,
                      status: quote.status,
                      version: quote.version,
                    }
                  : null,
              }
            : {}),
        };
      } else if (actor.role !== 'admin') {
        throw new TradingPermissionDeniedError('Unauthorized trading role.');
      }

      const baseState: TradingCurrentStateDto = {
        request: {
          id: request.id,
          status: request.status,
          version: request.version,
          cancelled_at: request.cancelled_at
            ? request.cancelled_at.toISOString()
            : null,
        },
      };

      if (target.action === 'accept_quote' && target.quoteId) {
        const quote = await this.stateRepos.quoteRepo.findById(
          target.quoteId,
          tx,
        );
        return {
          ...baseState,
          quote:
            quote && quote.request_id === request.id
              ? {
                  id: quote.id,
                  status: quote.status,
                  version: quote.version,
                }
              : null,
        };
      }

      return baseState;
    }

    // Allocation
    const allocation = await this.stateRepos.allocationRepo.findById(
      objectId,
      tx,
    );
    if (!allocation) {
      throw new AllocationNotFoundError('Allocation was not found.');
    }

    if (actor.role === 'artisan') {
      if (!actor.workshopId || allocation.workshop_id !== actor.workshopId) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }
    }

    const parentRequest = await this.stateRepos.quoteRequestRepo.findById(
      allocation.request_id,
      tx,
    );

    if (actor.role === 'buyer') {
      if (!parentRequest || parentRequest.buyer_id !== actor.accountId) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }
    } else if (actor.role !== 'artisan' && actor.role !== 'admin') {
      throw new TradingPermissionDeniedError('Unauthorized trading role.');
    }

    return {
      request: {
        id: parentRequest?.id ?? allocation.request_id,
        status: parentRequest?.status ?? 'buyer_accepted',
        version: parentRequest?.version ?? 1,
        cancelled_at: parentRequest?.cancelled_at
          ? parentRequest.cancelled_at.toISOString()
          : null,
      },
      allocation: {
        id: allocation.id,
        status: allocation.status,
        version: allocation.version,
      },
    };
  }

  /**
   * Executes a business mutation with idempotency guarantees (BR-27, SEC-06, INV-05).
   */
  async executeWithIdempotency<
    TResult,
    TState extends TradingCurrentStateDto = TradingCurrentStateDto,
  >(
    input: ExecuteWithIdempotencyInput<TResult, TState>,
  ): Promise<ExecuteWithIdempotencyResult<TResult, TState>> {
    // 1. Normalize and validate scope
    const scope = this.normalizeScope(input);

    // 2. Compute canonical incoming fingerprint
    const incomingFingerprint = this.fingerprintCalculator(input.payload);

    // 3. Atomic single-transaction replay check + authorized fresh currentState
    const replayMatch = await this.txRunner.run(async (tx) => {
      const existing = await this.idempotencyRepo.findByScope<TResult>(
        scope,
        tx,
        input.snapshotParser,
      );
      if (existing === null) {
        return null;
      }

      TradingIdempotencyPolicy.assertFingerprintMatches(
        existing.request_fingerprint,
        incomingFingerprint,
      );

      const currentState = await input.getCurrentState(tx);
      return { existing, currentState };
    });

    if (replayMatch !== null) {
      return this.buildResult({
        result: replayMatch.existing.result_snapshot,
        recordId: replayMatch.existing.id,
        replayed: true,
        committedAt: replayMatch.existing.created_at,
        currentState: replayMatch.currentState,
      });
    }

    // 4. Record not found: execute business mutation in atomic transaction
    try {
      const executionResult = await this.txRunner.run(async (tx) => {
        const { result, currentState } = await input.execute(tx);

        const now = input.now ?? new Date();
        const ttlHours = input.ttlHours ?? DEFAULT_TTL_HOURS;
        const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);

        const snapshotData =
          result === null || result === undefined
            ? ({} as TResult)
            : result;

        const recordInput: CreateIdempotencyRecordInput<TResult> = {
          idempotency_key: scope.idempotency_key,
          request_fingerprint: incomingFingerprint,
          account_id: scope.account_id,
          action: scope.action,
          object_type: scope.object_type,
          object_id: scope.object_id,
          result_snapshot: snapshotData,
          created_at: now,
          expires_at: expiresAt,
        };

        const savedRecord = await this.idempotencyRepo.save<TResult>(
          recordInput,
          tx,
          input.snapshotParser,
        );

        return {
          result,
          currentState,
          record: savedRecord,
        };
      });

      return this.buildResult({
        result: executionResult.result,
        recordId: executionResult.record.id,
        replayed: false,
        committedAt: executionResult.record.created_at,
        currentState: executionResult.currentState,
      });
    } catch (error: unknown) {
      // 5. Handle concurrent unique race condition
      if (isIdempotencyUniqueRaceError(error)) {
        const fallbackReplay = await this.txRunner.run(async (replayTx) => {
          const replayRecord =
            await this.idempotencyRepo.findAndVerifyReplay<TResult>(
              {
                ...scope,
                request_fingerprint: incomingFingerprint,
              },
              replayTx,
              input.snapshotParser,
            );

          if (!replayRecord) {
            return null;
          }

          const currentState = await input.getCurrentState(replayTx);
          return { replayRecord, currentState };
        });

        if (fallbackReplay !== null) {
          return this.buildResult({
            result: fallbackReplay.replayRecord.result_snapshot,
            recordId: fallbackReplay.replayRecord.id,
            replayed: true,
            committedAt: fallbackReplay.replayRecord.created_at,
            currentState: fallbackReplay.currentState,
          });
        }

        const existingRecord = await this.txRunner.run(async (replayTx) => {
          return this.idempotencyRepo.findByScope<TResult>(
            scope,
            replayTx,
            input.snapshotParser,
          );
        });

        if (existingRecord !== null) {
          TradingIdempotencyPolicy.assertFingerprintMatches(
            existingRecord.request_fingerprint,
            incomingFingerprint,
          );
        }
      } else if (isConcurrentRaceDomainError(error)) {
        // 5b. Handle FOR UPDATE lock serialization race
        const concurrentReplay = await this.txRunner.run(async (replayTx) => {
          const existingRecord = await this.idempotencyRepo.findByScope<TResult>(
            scope,
            replayTx,
            input.snapshotParser,
          );
          if (
            !existingRecord ||
            (input.now !== undefined &&
              existingRecord.expires_at.getTime() < input.now.getTime())
          ) {
            return null;
          }

          TradingIdempotencyPolicy.assertFingerprintMatches(
            existingRecord.request_fingerprint,
            incomingFingerprint,
          );

          const currentState = await input.getCurrentState(replayTx);
          return { existingRecord, currentState };
        });

        if (concurrentReplay !== null) {
          return this.buildResult({
            result: concurrentReplay.existingRecord.result_snapshot,
            recordId: concurrentReplay.existingRecord.id,
            replayed: true,
            committedAt: concurrentReplay.existingRecord.created_at,
            currentState: concurrentReplay.currentState,
          });
        }
      }

      throw error;
    }
  }

  // --- Private Helpers ---

  private normalizeScope<TResult, TState extends TradingCurrentStateDto>(
    input: ExecuteWithIdempotencyInput<TResult, TState>,
  ): IdempotencyScopeKey {
    const rawAccountId = input.account_id ?? input.accountId;
    if (rawAccountId === undefined || rawAccountId === null) {
      throw new InvalidTradingInputError(
        'account_id is required for idempotency scope.',
        { field: 'account_id' },
      );
    }
    const account_id = EntityId.of(rawAccountId, 'account_id').value;

    const action = (input.action ?? '').trim();
    if (action.length === 0) {
      throw new InvalidTradingInputError(
        'action must be a non-empty string for idempotency scope.',
        { field: 'action' },
      );
    }

    const rawObjectType = input.object_type ?? input.objectType ?? '';
    const object_type = rawObjectType.trim();
    if (object_type.length === 0) {
      throw new InvalidTradingInputError(
        'object_type must be a non-empty string for idempotency scope.',
        { field: 'object_type' },
      );
    }

    const rawObjectId = input.object_id ?? input.objectId;
    if (rawObjectId === undefined || rawObjectId === null) {
      throw new InvalidTradingInputError(
        'object_id is required for idempotency scope.',
        { field: 'object_id' },
      );
    }
    const object_id = EntityId.of(rawObjectId, 'object_id').value;

    const rawKey = (input.idempotency_key ?? input.idempotencyKey ?? '').trim();
    if (rawKey.length === 0) {
      throw new InvalidTradingInputError(
        'idempotency_key must be a non-empty string.',
        {
          field: 'idempotency_key',
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
        },
      );
    }
    if (rawKey.length > MAX_KEY_LENGTH) {
      throw new InvalidTradingInputError(
        `idempotency_key cannot exceed ${MAX_KEY_LENGTH} characters.`,
        {
          field: 'idempotency_key',
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
        },
      );
    }

    return Object.freeze({
      account_id,
      action,
      object_type,
      object_id,
      idempotency_key: rawKey,
    });
  }

  private buildResult<TResult, TState extends TradingCurrentStateDto>(params: {
    readonly result: TResult;
    readonly recordId: Id;
    readonly replayed: boolean;
    readonly committedAt: Date;
    readonly currentState: TState;
  }): ExecuteWithIdempotencyResult<TResult, TState> {
    const committed_at = params.committedAt.toISOString();
    const operation: OperationMetadata<TState> = Object.freeze({
      id: params.recordId,
      replayed: params.replayed,
      committed_at,
      current_state: params.currentState,
    });

    return Object.freeze({
      data: params.result,
      result: params.result,
      operation,
      replayed: params.replayed,
      currentState: params.currentState,
      recordId: params.recordId,
    });
  }
}
