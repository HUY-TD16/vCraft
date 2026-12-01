import { assertTradingActor } from '../helpers/trading-actor.helper';
import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type {
  AuthenticatedActor,
  Id,
  TrustedActor,
} from '../../../../common/application/types/contract-types';
import type { IWorkshopContract } from '../../../workshops/public/contracts/workshop.contract';
import {
  Allocation,
  AllocationNotFoundError,
  type BatchLinkCandidateInput,
  ConcurrencyConflictError,
  EntityId,
  InvalidStateTransitionError,
  InvalidTradingInputError,
  Quantity,
  QuoteRequestNotFoundError,
  TRADING_INVARIANTS,
  TradingIdempotencyPolicy,
  TradingResourceNotFoundError,
  Version,
} from '../../domain';
import {
  computeCanonicalFingerprint,
  validateUuidV4,
} from '../../domain/utilities';
import type {
  AcceptanceCurrentStateDto,
  AcceptanceDto,
  AcceptanceOperationDto,
  AllocationDto,
} from '../../public/dtos/acceptance.dto';
import type {
  AcceptanceExecutionOptions,
  AcceptanceInput,
  ExecuteIdempotentContractInput,
  ExecuteIdempotentContractResult,
  ITradingContract,
  LinkBatchItemContractInput,
  LinkBatchesCommitInput,
  LinkBatchesContractInput,
  LinkBatchesContractResult,
  LinkBatchesPrepareResult,
  SendRequestCommitInput,
  SendRequestContractInput,
  SendRequestContractResult,
} from '../../public/contracts/trading.contract';
import type {
  TradingCurrentStateDto,
  WorkshopRefDto,
} from '../dtos/trading-persistence.dtos';
import { QuoteRequestMapper } from '../mappers/quote-request.mapper';
import type {
  IAllocationRepository,
  IIdempotencyRecordRepository,
  IQuoteRepository,
  IQuoteRequestRepository,
  IRequestRecipientRepository,
} from '../ports/repositories/trading-repositories.port';
import type { TradingIdempotencyService } from './trading-idempotency.service';

const DEFAULT_IDEMPOTENCY_TTL_HOURS = 24;
const MAX_BATCH_LINKS_PER_REQUEST = 100;

interface NormalizedBatchLinkItem {
  readonly batch_id: Id;
  readonly linked_quantity: number;
}

export interface ExecuteAcceptanceInternalInput
  extends AcceptanceExecutionOptions {
  readonly requestId: Id;
  readonly expectedRequestVersion: number;
  readonly actor: TrustedActor | AuthenticatedActor;
  readonly quoteId: Id;
  readonly expectedQuoteVersion: number;
}

export interface ExecuteAcceptanceResult {
  readonly data: AcceptanceDto;
  readonly currentState: AcceptanceCurrentStateDto;
}

/**
 * Application service implementing `ITradingContract` (`docs/contracts/backend.md`,
 * `UC-15`, `UC-19`, `UC-23`, `BR-16`, `BR-20`, `BR-24`, `BR-27`, `SEC-06`, `SEC-13`).
 */
export class TradingAcceptanceService implements ITradingContract {
  constructor(
    private readonly quoteRequestRepo: IQuoteRequestRepository,
    private readonly recipientRepo: IRequestRecipientRepository,
    private readonly quoteRepo: IQuoteRepository,
    private readonly allocationRepo: IAllocationRepository,
    private readonly idempotencyRepo: IIdempotencyRecordRepository,
    private readonly workshopContract?: IWorkshopContract,
    private readonly idempotencyService?: TradingIdempotencyService,
  ) {}

  async findAcceptanceReplay(
    input: AcceptanceInput & { idempotencyKey: string },
    tx: TransactionContext,
  ): Promise<{
    data: AcceptanceDto;
    operation: AcceptanceOperationDto;
  } | null> {
    const actorId = this.assertBuyerActor(input.actor);
    const requestId = EntityId.of(input.requestId, 'id').value;
    const quoteId = EntityId.of(input.quoteId, 'quote_id').value;
    const expectedRequestVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const expectedQuoteVersion = Version.of(
      input.expectedQuoteVersion,
      'expected_quote_version',
    ).value;

    const normalizedKey = this.validateIdempotencyKey(input.idempotencyKey);

    const request = await this.quoteRequestRepo.findById(requestId, tx);
    if (!request || request.buyer_id !== actorId) {
      throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
    }

    const existing = await this.idempotencyRepo.findByScope<AcceptanceDto>(
      {
        account_id: actorId,
        action: 'accept_quote',
        object_type: 'QuoteRequest',
        object_id: requestId,
        idempotency_key: normalizedKey,
      },
      tx,
    );

    if (!existing) {
      return null;
    }

    const incomingFingerprint = this.buildAcceptanceFingerprint({
      quoteId,
      expectedRequestVersion,
      expectedQuoteVersion,
    });
    TradingIdempotencyPolicy.assertFingerprintMatches(
      existing.request_fingerprint,
      incomingFingerprint,
    );

    const quote = await this.quoteRepo.findById(quoteId, tx);

    const currentState: AcceptanceOperationDto['current_state'] = Object.freeze(
      {
        request: Object.freeze({
          id: request.id,
          status: request.status,
          version: request.version,
          cancelled_at: request.cancelled_at
            ? request.cancelled_at.toISOString()
            : null,
        }),
        quote:
          quote && quote.request_id === request.id
            ? Object.freeze({
                id: quote.id,
                status: quote.status,
                version: quote.version,
              })
            : null,
      },
    );

    return {
      data: existing.result_snapshot,
      operation: Object.freeze({
        id: existing.id,
        replayed: true,
        committed_at: existing.created_at.toISOString(),
        current_state: currentState,
      }),
    };
  }

  async prepareAcceptance(
    input: AcceptanceInput,
    tx: TransactionContext,
  ): Promise<{ workshopIds: Id[] }> {
    const actorId = this.assertBuyerActor(input.actor);
    const requestId = EntityId.of(input.requestId, 'id').value;
    const quoteId = EntityId.of(input.quoteId, 'quote_id').value;
    Version.of(input.expectedRequestVersion, 'expected_request_version');
    Version.of(input.expectedQuoteVersion, 'expected_quote_version');
    this.requireWorkshopContract();

    const request = await this.quoteRequestRepo.findById(requestId, tx);
    if (!request || request.buyer_id !== actorId) {
      throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
    }

    const quote = await this.quoteRepo.findById(quoteId, tx);
    if (!quote || quote.request_id !== request.id) {
      throw new TradingResourceNotFoundError('Quote was not found.', {
        entity: 'Quote',
      });
    }

    return { workshopIds: [quote.workshop_id] };
  }

  async accept(
    input: AcceptanceInput & { idempotencyKey: string },
    tx: TransactionContext,
    options?: AcceptanceExecutionOptions,
  ): Promise<{
    data: AcceptanceDto;
    operation: AcceptanceOperationDto;
  }> {
    const normalizedKey = this.validateIdempotencyKey(input.idempotencyKey);
    const actorId = this.assertBuyerActor(input.actor);
    const requestId = EntityId.of(input.requestId, 'id').value;
    const quoteId = EntityId.of(input.quoteId, 'quote_id').value;
    const expectedRequestVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const expectedQuoteVersion = Version.of(
      input.expectedQuoteVersion,
      'expected_quote_version',
    ).value;
    this.requireWorkshopContract();

    const now = options?.now ?? new Date();
    const { data, currentState } = await this.executeAcceptance(
      {
        requestId,
        expectedRequestVersion,
        actor: input.actor,
        quoteId,
        expectedQuoteVersion,
        expectedWorkshopId: options?.expectedWorkshopId,
        now,
      },
      tx,
    );

    const fingerprint = this.buildAcceptanceFingerprint({
      quoteId,
      expectedRequestVersion,
      expectedQuoteVersion,
    });
    const expiresAt = new Date(
      now.getTime() + DEFAULT_IDEMPOTENCY_TTL_HOURS * 60 * 60 * 1000,
    );

    const savedRecord = await this.idempotencyRepo.save<AcceptanceDto>(
      {
        idempotency_key: normalizedKey,
        request_fingerprint: fingerprint,
        account_id: actorId,
        action: 'accept_quote',
        object_type: 'QuoteRequest',
        object_id: requestId,
        result_snapshot: data,
        created_at: now,
        expires_at: expiresAt,
      },
      tx,
    );

    return {
      data,
      operation: Object.freeze({
        id: savedRecord.id,
        replayed: false,
        committed_at: savedRecord.created_at.toISOString(),
        current_state: {
          request: currentState.request,
          quote: currentState.quote ?? null,
        },
      }),
    };
  }

  /**
   * Executes the core locked acceptance mutation inside an active transaction.
   * Used directly when an outer transaction owns `IdempotencyRecord` persistence.
   */
  async executeAcceptance(
    input: ExecuteAcceptanceInternalInput,
    tx: TransactionContext,
  ): Promise<ExecuteAcceptanceResult> {
    const actorId = this.assertBuyerActor(input.actor);
    const requestId = EntityId.of(input.requestId, 'id').value;
    const quoteId = EntityId.of(input.quoteId, 'quote_id').value;
    const expectedRequestVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const expectedQuoteVersion = Version.of(
      input.expectedQuoteVersion,
      'expected_quote_version',
    ).value;
    const workshopContract = this.requireWorkshopContract();

    const lockedRequest = await this.quoteRequestRepo.lockById(requestId, tx);
    if (!lockedRequest || lockedRequest.buyer_id !== actorId) {
      throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
    }

    let workshopIdToLock = input.expectedWorkshopId;
    if (!workshopIdToLock) {
      const preQuote = await this.quoteRepo.findById(quoteId, tx);
      if (!preQuote || preQuote.request_id !== lockedRequest.id) {
        throw new TradingResourceNotFoundError('Quote was not found.', {
          entity: 'Quote',
        });
      }
      workshopIdToLock = preQuote.workshop_id;
    }

    const lockedRecipient = await this.recipientRepo.lockByRequestAndWorkshop(
      requestId,
      workshopIdToLock,
      tx,
    );
    if (!lockedRecipient) {
      throw new TradingResourceNotFoundError(
        'RequestRecipient was not found.',
        { entity: 'RequestRecipient' },
      );
    }

    const lockedQuote = await this.quoteRepo.lockById(quoteId, tx);
    if (!lockedQuote || lockedQuote.request_id !== lockedRequest.id) {
      throw new TradingResourceNotFoundError('Quote was not found.', {
        entity: 'Quote',
      });
    }

    if (lockedQuote.workshop_id !== workshopIdToLock) {
      throw new ConcurrencyConflictError(
        `Quote ${quoteId} workshop changed concurrently during acceptance.`,
        {
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
          entity: 'Quote',
        },
      );
    }

    lockedRequest.assertNotCancelled();
    lockedRequest.assertVersionMatches(expectedRequestVersion);

    let workshopIsActive = false;
    const summary = await workshopContract.getWorkshopSummary(
      lockedQuote.workshop_id,
    );
    if (!summary) {
      throw new TradingResourceNotFoundError('Workshop was not found.', {
        entity: 'Workshop',
      });
    }

    const workshopName = summary.name.trim();
    if (workshopName.length === 0) {
      throw new InvalidStateTransitionError(
        'Workshop summary name cannot be empty.',
        { entity: 'Workshop' },
      );
    }

    const workshopRef: WorkshopRefDto = Object.freeze({
      id: summary.id,
      name: workshopName,
    });
    workshopIsActive = summary.status === 'active';

    const now = input.now ?? new Date();

    const { quote: acceptedQuote, recipientHistory } = lockedQuote.acceptDirect(
      {
        request: lockedRequest,
        recipientId: lockedRecipient.id,
        actorId,
        expectedQuoteVersion,
        workshopIsActive,
        now,
      },
    );

    const { request: acceptedRequest, statusLogs } =
      lockedRequest.markBuyerAccepted({
        buyerId: actorId,
        expectedVersion: expectedRequestVersion,
        now,
      });

    const { allocation, log: allocationLog } =
      Allocation.createFromAcceptedQuote({
        id: '1',
        request_id: acceptedRequest.id,
        workshop_id: acceptedQuote.workshop_id,
        quote_id: acceptedQuote.id,
        quantity: acceptedRequest.quantity!,
        unit_price: acceptedQuote.unit_price,
        committed_delivery_at: acceptedQuote.committed_delivery_at,
        actorId,
        now,
      });

    const savedQuote = await this.quoteRepo.update(
      {
        quote: acceptedQuote,
        expectedVersion: expectedQuoteVersion,
        recipientHistory,
      },
      tx,
    );

    const savedRequest = await this.quoteRequestRepo.update(
      {
        request: acceptedRequest,
        expectedVersion: expectedRequestVersion,
        statusLogs,
      },
      tx,
    );

    const savedAllocation = await this.allocationRepo.create(
      {
        allocation,
        log: allocationLog,
        useEntityId: false,
      },
      tx,
    );

    const allocationDto: AllocationDto = Object.freeze({
      id: savedAllocation.id,
      request_id: savedAllocation.request_id,
      workshop: workshopRef,
      quote_id: savedAllocation.quote_id,
      quantity: savedAllocation.quantity,
      unit_price: savedAllocation.unit_price,
      committed_delivery_at: savedAllocation.committed_delivery_at.toISOString(),
      status: savedAllocation.status,
      version: savedAllocation.version,
      started_at: savedAllocation.started_at
        ? savedAllocation.started_at.toISOString()
        : null,
      started_by: null,
      handed_over_at: savedAllocation.handed_over_at
        ? savedAllocation.handed_over_at.toISOString()
        : null,
      handed_over_by: null,
      delivery_note: savedAllocation.delivery_note,
      admin_handed_over: savedAllocation.admin_handed_over,
      admin_handover_reason: savedAllocation.admin_handover_reason,
      admin_delivery_evidence: savedAllocation.admin_delivery_evidence,
      admin_handover_actual_at: savedAllocation.admin_handover_actual_at
        ? savedAllocation.admin_handover_actual_at.toISOString()
        : null,
      traceability_warning: savedAllocation.deriveTraceabilityWarning(
        new Set<string>(),
      ),
    });

    const acceptanceDto: AcceptanceDto = Object.freeze({
      request_id: savedRequest.id,
      request_status: savedRequest.status,
      request_version: savedRequest.version,
      allocations: Object.freeze([allocationDto]) as AllocationDto[],
    });

    const currentState: AcceptanceCurrentStateDto = Object.freeze({
      request: Object.freeze({
        id: savedRequest.id,
        status: savedRequest.status,
        version: savedRequest.version,
        cancelled_at: savedRequest.cancelled_at
          ? savedRequest.cancelled_at.toISOString()
          : null,
      }),
      quote: Object.freeze({
        id: savedQuote.id,
        status: savedQuote.status,
        version: savedQuote.version,
      }),
    });

    return {
      data: acceptanceDto,
      currentState,
    };
  }

  async prepareSendRequest(
    input: SendRequestContractInput,
    tx: TransactionContext,
  ): Promise<{ readonly categoryId: Id }> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage: 'Temporary password session cannot send quote requests.',
      roleDeniedMessage: 'Only buyers can send quote requests.',
    });
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    Version.of(input.expectedRequestVersion, 'expected_request_version');

    const draft = await this.quoteRequestRepo.findById(requestId, tx);
    if (!draft) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${requestId} was not found.`,
        { entity: 'QuoteRequest', id: requestId },
      );
    }

    draft.assertOwner(actorId);

    if (!draft.category_id) {
      throw new InvalidTradingInputError(
        'category_id is required before sending a QuoteRequest.',
        { field: 'category_id' },
      );
    }

    return { categoryId: draft.category_id };
  }

  async commitSendRequest(
    input: SendRequestCommitInput,
    tx: TransactionContext,
  ): Promise<SendRequestContractResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage: 'Temporary password session cannot send quote requests.',
      roleDeniedMessage: 'Only buyers can send quote requests.',
    });
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;

    const lockedRequest = await this.quoteRequestRepo.lockById(requestId, tx);
    if (!lockedRequest) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${requestId} was not found.`,
        { entity: 'QuoteRequest', id: requestId },
      );
    }

    lockedRequest.assertOwner(actorId);

    if (!lockedRequest.category_id) {
      throw new InvalidTradingInputError(
        'category_id is required before sending a QuoteRequest.',
        { field: 'category_id' },
      );
    }

    if (lockedRequest.category_id !== input.expectedCategoryId) {
      throw new ConcurrencyConflictError(
        'QuoteRequest category_id changed concurrently while acquiring locks.',
        {
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
          entity: 'QuoteRequest',
        },
      );
    }

    if (input.assertEligibleWorkshops) {
      await input.assertEligibleWorkshops(
        lockedRequest.category_id,
        input.eligibleWorkshopIds,
        tx,
      );
    }

    const now = input.now ?? new Date();
    const { request: updated, statusLog, recipientWorkshopIds } =
      lockedRequest.sendToArtisans({
        buyerId: actorId,
        expectedVersion,
        eligibleWorkshopIds: input.eligibleWorkshopIds,
        now,
      });

    const saved = await this.quoteRequestRepo.update(
      {
        request: updated,
        expectedVersion,
        statusLogs: [statusLog],
      },
      tx,
    );

    await this.recipientRepo.createMany(
      recipientWorkshopIds.map((workshopId) => ({
        request_id: updated.id,
        workshop_id: workshopId,
        sent_at: now,
      })),
      tx,
    );

    const detail =
      typeof this.quoteRequestRepo.findDetailById === 'function'
        ? await this.quoteRequestRepo.findDetailById(saved.id, tx)
        : null;

    const buyerRequestDto =
      QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
        detail,
        fallbackEntity: saved,
        now,
      });

    const currentState: TradingCurrentStateDto = Object.freeze({
      request: Object.freeze({
        id: saved.id,
        status: saved.status,
        version: saved.version,
        cancelled_at: saved.cancelled_at
          ? saved.cancelled_at.toISOString()
          : null,
      }),
    });

    return {
      id: saved.id,
      status: saved.status,
      version: saved.version,
      cancelled_at: saved.cancelled_at ? saved.cancelled_at.toISOString() : null,
      request: buyerRequestDto,
      currentState,
    };
  }

  async prepareLinkBatches(
    input: LinkBatchesContractInput,
    tx: TransactionContext,
  ): Promise<LinkBatchesPrepareResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot link batches to allocations.',
      roleDeniedMessage:
        'Only artisans can link production batches to allocations.',
      requireWorkshop: true,
      workshopDeniedMessage: 'Artisan actor is not associated with any workshop.',
    });

    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const allocationId = EntityId.of(input.allocationId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedAllocationVersion,
      'expected_allocation_version',
    ).value;
    const normalizedLinks = this.normalizeBatchLinkItems(input.links);

    const preAllocation = await this.allocationRepo.findById(allocationId, tx);
    if (!preAllocation || preAllocation.workshop_id !== workshopId) {
      throw new AllocationNotFoundError('Allocation was not found.', {
        entity: 'Allocation',
        id: allocationId,
      });
    }

    const lockedRequest = await this.quoteRequestRepo.lockById(
      preAllocation.request_id,
      tx,
    );
    if (!lockedRequest) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${preAllocation.request_id} was not found.`,
        { entity: 'QuoteRequest', id: preAllocation.request_id },
      );
    }

    const lockedAllocation = await this.allocationRepo.lockById(
      allocationId,
      tx,
    );
    if (!lockedAllocation || lockedAllocation.workshop_id !== workshopId) {
      throw new AllocationNotFoundError('Allocation was not found.', {
        entity: 'Allocation',
        id: allocationId,
      });
    }

    if (lockedAllocation.request_id !== lockedRequest.id) {
      throw new ConcurrencyConflictError(
        `Allocation ${allocationId} request reference changed concurrently.`,
        {
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
          entity: 'Allocation',
        },
      );
    }

    lockedRequest.assertNotCancelled();
    if (
      lockedRequest.status !== 'in_production' &&
      lockedRequest.status !== 'buyer_accepted'
    ) {
      throw new InvalidStateTransitionError(
        `Cannot modify batch links on Allocation when QuoteRequest status is "${lockedRequest.status}".`,
        {
          invariant: TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
          entity: 'QuoteRequest',
        },
      );
    }

    lockedAllocation.assertWorkshopOwner(workshopId);
    lockedAllocation.assertVersionMatches(expectedVersion);

    if (lockedAllocation.status !== 'in_production') {
      throw new InvalidStateTransitionError(
        `Batch links can only be modified while Allocation is in "in_production" status (current: "${lockedAllocation.status}").`,
        {
          invariant: TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
          entity: 'Allocation',
        },
      );
    }

    const seenBatchIds = new Set<string>();
    let totalLinkedQuantity = 0n;
    for (const link of normalizedLinks) {
      if (seenBatchIds.has(link.batch_id)) {
        throw new InvalidTradingInputError(
          `Duplicate batch_id (${link.batch_id}) in links payload.`,
          {
            invariant:
              TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
            field: 'batch_id',
          },
        );
      }
      seenBatchIds.add(link.batch_id);
      totalLinkedQuantity += BigInt(link.linked_quantity);
    }

    if (totalLinkedQuantity > BigInt(lockedAllocation.quantity)) {
      throw new InvalidTradingInputError(
        `Total linked_quantity (${totalLinkedQuantity.toString()}) cannot exceed Allocation quantity (${lockedAllocation.quantity}).`,
        {
          invariant:
            TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
          field: 'linked_quantity',
        },
      );
    }

    return {
      allocationId,
      workshopId,
      batchIds: normalizedLinks.map((item) => item.batch_id),
    };
  }

  async commitLinkBatches(
    input: LinkBatchesCommitInput,
    tx: TransactionContext,
  ): Promise<LinkBatchesContractResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot link batches to allocations.',
      roleDeniedMessage:
        'Only artisans can link production batches to allocations.',
      requireWorkshop: true,
      workshopDeniedMessage: 'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const allocationId = EntityId.of(input.allocationId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedAllocationVersion,
      'expected_allocation_version',
    ).value;
    const normalizedLinks = this.normalizeBatchLinkItems(input.links);

    const lockedAllocation =
      (await this.allocationRepo.findById(allocationId, tx)) ??
      (await this.allocationRepo.lockById(allocationId, tx));
    if (!lockedAllocation || lockedAllocation.workshop_id !== workshopId) {
      throw new AllocationNotFoundError('Allocation was not found.', {
        entity: 'Allocation',
        id: allocationId,
      });
    }

    const lockedRequest =
      (await this.quoteRequestRepo.findById(lockedAllocation.request_id, tx)) ??
      (await this.quoteRequestRepo.lockById(lockedAllocation.request_id, tx));
    if (!lockedRequest) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${lockedAllocation.request_id} was not found.`,
        { entity: 'QuoteRequest', id: lockedAllocation.request_id },
      );
    }

    const publishedBatchIds = new Set<string>();
    const candidateInputs: BatchLinkCandidateInput[] = [];

    if (normalizedLinks.length > 0) {
      const verifiedById = new Map<
        string,
        LinkBatchesCommitInput['verifiedBatches'][number]
      >();

      for (const batch of input.verifiedBatches) {
        if (batch && typeof batch.id === 'string') {
          const normalizedBatchId = EntityId.of(batch.id, 'batch.id').value;
          verifiedById.set(normalizedBatchId, batch);
        }
      }

      for (const link of normalizedLinks) {
        const verified = verifiedById.get(link.batch_id);
        if (!verified) {
          throw new TradingResourceNotFoundError(
            `Batch ${link.batch_id} was not found or does not belong to workshop ${workshopId}.`,
            {
              invariant:
                TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
              entity: 'Batch',
              id: link.batch_id,
            },
          );
        }

        const returnedWorkshopId =
          verified.workshopId ?? verified.workshop_id ?? workshopId;
        if (returnedWorkshopId !== workshopId) {
          throw new TradingResourceNotFoundError(
            `Batch ${link.batch_id} does not belong to workshop ${workshopId}.`,
            {
              invariant:
                TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
              entity: 'Batch',
              id: link.batch_id,
            },
          );
        }

        if (verified.status === 'published') {
          publishedBatchIds.add(link.batch_id);
        }

        candidateInputs.push({
          batch_id: link.batch_id,
          batch_workshop_id: returnedWorkshopId,
          linked_quantity: link.linked_quantity,
        });
      }
    }

    const now = input.now ?? new Date();
    const { allocation: updatedAllocation, log } =
      lockedAllocation.replaceBatchLinks({
        request: lockedRequest,
        actorId,
        actorWorkshopId: workshopId,
        expectedVersion,
        batchLinks: candidateInputs,
        now,
      });

    const savedAllocation = await this.allocationRepo.update(
      {
        allocation: updatedAllocation,
        expectedVersion,
        logs: [log],
        syncBatchLinks: true,
      },
      tx,
    );

    const traceabilityWarning =
      updatedAllocation.deriveTraceabilityWarning(publishedBatchIds);

    const hydratedDetail =
      typeof this.allocationRepo.findDetailById === 'function'
        ? await this.allocationRepo.findDetailById(savedAllocation.id, tx)
        : null;

    let allocationDto: AllocationDto;
    if (hydratedDetail) {
      allocationDto = Object.freeze({
        ...hydratedDetail.allocation,
        version: savedAllocation.version,
        status: savedAllocation.status,
        traceability_warning: traceabilityWarning,
      });
    } else {
      let workshopRef: WorkshopRefDto = Object.freeze({
        id: savedAllocation.workshop_id,
        name: '',
      });
      if (this.workshopContract) {
        const summary = await this.workshopContract.getWorkshopSummary(
          savedAllocation.workshop_id,
        );
        if (summary) {
          workshopRef = Object.freeze({
            id: summary.id,
            name: summary.name,
          });
        }
      }

      allocationDto = Object.freeze({
        id: savedAllocation.id,
        request_id: savedAllocation.request_id,
        workshop: workshopRef,
        quote_id: savedAllocation.quote_id,
        quantity: savedAllocation.quantity,
        unit_price: savedAllocation.unit_price,
        committed_delivery_at:
          savedAllocation.committed_delivery_at.toISOString(),
        status: savedAllocation.status,
        version: savedAllocation.version,
        started_at: savedAllocation.started_at
          ? savedAllocation.started_at.toISOString()
          : null,
        started_by: savedAllocation.started_by
          ? Object.freeze({
              id: savedAllocation.started_by,
              display_name: null,
            })
          : null,
        handed_over_at: savedAllocation.handed_over_at
          ? savedAllocation.handed_over_at.toISOString()
          : null,
        handed_over_by: savedAllocation.handed_over_by
          ? Object.freeze({
              id: savedAllocation.handed_over_by,
              display_name: null,
            })
          : null,
        delivery_note: savedAllocation.delivery_note,
        admin_handed_over: savedAllocation.admin_handed_over,
        admin_handover_reason: savedAllocation.admin_handover_reason,
        admin_delivery_evidence: savedAllocation.admin_delivery_evidence,
        admin_handover_actual_at: savedAllocation.admin_handover_actual_at
          ? savedAllocation.admin_handover_actual_at.toISOString()
          : null,
        traceability_warning: traceabilityWarning,
      });
    }

    const currentState: TradingCurrentStateDto = Object.freeze({
      request: Object.freeze({
        id: lockedRequest.id,
        status: lockedRequest.status,
        version: lockedRequest.version,
        cancelled_at: lockedRequest.cancelled_at
          ? lockedRequest.cancelled_at.toISOString()
          : null,
      }),
      allocation: Object.freeze({
        id: savedAllocation.id,
        status: savedAllocation.status,
        version: savedAllocation.version,
      }),
    });

    return Object.freeze({
      allocation: allocationDto,
      currentState,
    });
  }

  async executeIdempotent<TResult>(
    input: ExecuteIdempotentContractInput<TResult>,
  ): Promise<ExecuteIdempotentContractResult<TResult>> {
    if (!this.idempotencyService) {
      throw new Error(
        'TradingIdempotencyService is required to execute idempotent trading contract operations.',
      );
    }
    const exec = await this.idempotencyService.executeHttpMutation(input);
    return {
      data: exec.data,
      operation: exec.operation,
      replayed: exec.replayed,
      currentState: exec.currentState,
    };
  }

  private normalizeBatchLinkItems(
    links: readonly LinkBatchItemContractInput[],
  ): NormalizedBatchLinkItem[] {
    if (!Array.isArray(links)) {
      throw new InvalidTradingInputError('links must be an array.', {
        field: 'links',
      });
    }

    if (links.length > MAX_BATCH_LINKS_PER_REQUEST) {
      throw new InvalidTradingInputError(
        `links cannot contain more than ${MAX_BATCH_LINKS_PER_REQUEST} items.`,
        { field: 'links' },
      );
    }

    const normalizedLinks: NormalizedBatchLinkItem[] = [];
    for (let i = 0; i < links.length; i++) {
      const item = links[i];
      if (!item || typeof item !== 'object') {
        throw new InvalidTradingInputError(
          `links[${i}] must be a valid batch link object.`,
          { field: 'links' },
        );
      }

      const rawBatchId = item.batch_id ?? item.batchId;
      if (
        rawBatchId === undefined ||
        rawBatchId === null ||
        rawBatchId === ''
      ) {
        throw new InvalidTradingInputError(`links[${i}].batch_id is required.`, {
          field: 'batch_id',
        });
      }
      const batchId = EntityId.of(rawBatchId, 'batch_id').value;

      const rawLinkedQty = item.linked_quantity ?? item.linkedQuantity;
      if (rawLinkedQty === undefined || rawLinkedQty === null) {
        throw new InvalidTradingInputError(
          `links[${i}].linked_quantity is required.`,
          { field: 'linked_quantity' },
        );
      }
      const linkedQuantity = Quantity.of(
        rawLinkedQty,
        'linked_quantity',
      ).value;

      normalizedLinks.push(
        Object.freeze({
          batch_id: batchId,
          linked_quantity: linkedQuantity,
        }),
      );
    }
    return normalizedLinks;
  }

  private requireWorkshopContract(): IWorkshopContract {
    if (!this.workshopContract) {
      throw new Error(
        'Workshop contract is required for trading acceptance.',
      );
    }
    return this.workshopContract;
  }

  private assertBuyerActor(actor: TrustedActor | AuthenticatedActor): Id {
    assertTradingActor(actor, {
      expectedRole: 'buyer',
      tempPasswordMessage: 'Temporary password session cannot accept quotes.',
      roleDeniedMessage: 'Only buyers can accept quotes for quote requests.',
    });

    return EntityId.of(actor.accountId, 'accountId').value;
  }

  private validateIdempotencyKey(rawKey: string): string {
    if (typeof rawKey !== 'string' || !validateUuidV4(rawKey, { trim: true })) {
      throw new InvalidTradingInputError(
        'Header X-Idempotency-Key must be a valid UUID v4.',
        {
          field: 'X-Idempotency-Key',
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
        },
      );
    }
    return rawKey.trim().toLowerCase();
  }

  private buildAcceptanceFingerprint(params: {
    readonly quoteId: Id;
    readonly expectedRequestVersion: number;
    readonly expectedQuoteVersion: number;
  }): string {
    return computeCanonicalFingerprint({
      quote_id: params.quoteId,
      expected_request_version: params.expectedRequestVersion,
      expected_quote_version: params.expectedQuoteVersion,
    });
  }
}
