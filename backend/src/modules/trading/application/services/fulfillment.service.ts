import type {
  TransactionContext,
  TransactionRunner,
} from '../../../../common/application/ports/transaction-runner';
import type {
  AuthenticatedActor,
  Id,
  TrustedActor,
} from '../../../../common/application/types/contract-types';
import {
  createPageResult,
  type PageResult,
} from '../../../../common/application/types/pagination';
import type { IWorkshopContract } from '../../../workshops/public/contracts/workshop.contract';
import {
  ALLOCATION_STATUSES,
  Allocation,
  AllocationNotFoundError,
  type AllocationStatus,
  ConcurrencyConflictError,
  EntityId,
  InvalidTradingInputError,
  MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH,
  MAX_ADMIN_HANDOVER_TEXT_LENGTH,
  MAX_DELIVERY_NOTE_LENGTH,
  QuoteRequest,
  QuoteRequestNotFoundError,
  TRADING_INVARIANTS,
  TradingPermissionDeniedError,
  Version,
  parseTradingInstant,
} from '../../domain';
import type {
  AdminRequestDto,
  AllocationBatchDto,
  AllocationDetailDto,
  AllocationDto,
  AllocationEventDto,
  BuyerRequestDto,
  DeliveryConfirmationDto,
  TradingCurrentStateDto,
  WorkshopRefDto,
} from '../dtos/trading-persistence.dtos';
import {
  assertTradingActor,
  assertTradingNormalSession,
} from '../helpers/trading-actor.helper';
import { resolveTradingPagination } from '../helpers/trading-pagination.helper';
import { QuoteRequestMapper } from '../mappers/quote-request.mapper';
import type { ITradingReadQueries } from '../ports/queries/trading-read.queries.port';
import type {
  AllocationDetailRecord,
  IAllocationRepository,
  IQuoteRequestRepository,
} from '../ports/repositories/trading-repositories.port';

export interface AllocationMutationResult {
  readonly allocation: AllocationDto;
  readonly currentState: TradingCurrentStateDto;
}

export interface DeliveryConfirmationResult<TRequest = BuyerRequestDto> {
  readonly request: TRequest;
  readonly currentState: TradingCurrentStateDto;
}

export class FulfillmentService {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly quoteRequestRepo: IQuoteRequestRepository,
    private readonly allocationRepo: IAllocationRepository,
    private readonly readQueries: ITradingReadQueries,
    private readonly workshopContract?: IWorkshopContract,
  ) {}

  async listRequestAllocations(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly query?: {
      readonly status?: string;
      readonly page?: number;
      readonly limit?: number;
    };
  }): Promise<PageResult<AllocationDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access quote request allocations.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const allocationsResult = await this.txRunner.run(async (tx) => {
      const request = await this.quoteRequestRepo.findById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

      let scopedWorkshopId: Id | undefined;

      if (input.actor.role === 'buyer') {
        if (request.buyer_id !== input.actor.accountId) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }
      } else if (input.actor.role === 'artisan') {
        if (!input.actor.workshopId) {
          throw new TradingPermissionDeniedError(
            'Artisan actor must belong to an active workshop.',
          );
        }
        const workshopId = EntityId.of(
          input.actor.workshopId,
          'workshopId',
        ).value;
        const ownAllocation =
          await this.allocationRepo.findByRequestAndWorkshop(
            requestId,
            workshopId,
            tx,
          );
        if (!ownAllocation) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }
        scopedWorkshopId = workshopId;
      } else if (input.actor.role !== 'admin') {
        throw new TradingPermissionDeniedError('Unauthorized trading role.');
      }

      return this.allocationRepo.findAllocationsWithDetails(
        {
          requestId,
          workshopId: scopedWorkshopId,
          status: input.query?.status,
          page,
          limit,
        },
        tx,
      );
    });

    return createPageResult(
      allocationsResult.rows,
      allocationsResult.totalRecords,
      { page, limit },
    );
  }

  async listArtisanAllocations(input: {
    readonly actor: AuthenticatedActor;
    readonly query?: {
      readonly status?: string;
      readonly delivery_deadline?: string;
      readonly request_id?: string;
      readonly page?: number;
      readonly limit?: number;
    };
  }): Promise<PageResult<AllocationDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot access artisan allocations.',
      roleDeniedMessage: 'Only artisans can view workshop allocations.',
      requireWorkshop: true,
      workshopDeniedMessage: 'Artisan actor must belong to an active workshop.',
    });

    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    let statusFilter: AllocationStatus | undefined;
    if (
      input.query?.status !== undefined &&
      input.query.status !== null &&
      input.query.status !== ''
    ) {
      if (
        !ALLOCATION_STATUSES.includes(input.query.status as AllocationStatus)
      ) {
        throw new InvalidTradingInputError(
          `Invalid allocation status "${input.query.status}". Allowed values: ${ALLOCATION_STATUSES.join(', ')}.`,
          { field: 'status' },
        );
      }
      statusFilter = input.query.status as AllocationStatus;
    }

    let deliveryDeadline: Date | undefined;
    const rawDeadline = input.query?.delivery_deadline;
    if (
      rawDeadline !== undefined &&
      rawDeadline !== null &&
      rawDeadline !== ''
    ) {
      deliveryDeadline = parseTradingInstant(rawDeadline, 'delivery_deadline', {
        missingMessage:
          'delivery_deadline must be a valid ISO date or date-time string.',
      });
    }

    const requestIdFilter =
      input.query?.request_id !== undefined &&
      input.query.request_id !== null &&
      input.query.request_id !== ''
        ? EntityId.of(input.query.request_id, 'request_id').value
        : undefined;

    const result = await this.txRunner.run((tx) =>
      this.allocationRepo.findArtisanAllocations(
        {
          workshopId,
          status: statusFilter,
          deliveryDeadline,
          requestId: requestIdFilter,
          page,
          limit,
        },
        tx,
      ),
    );

    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  async getAllocationById(input: {
    readonly actor: AuthenticatedActor;
    readonly id: Id;
    readonly tx?: TransactionContext;
  }): Promise<AllocationDetailDto> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access allocation details.',
    );

    const allocationId = EntityId.of(input.id, 'id').value;
    const artisanWorkshopId = this.resolveReadPrincipalWorkshop(input.actor);

    const run = async (tx: TransactionContext): Promise<AllocationDetailDto> => {
      const detail = await this.allocationRepo.findDetailById(allocationId, tx);
      if (!detail) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }

      if (input.actor.role === 'buyer') {
        if (detail.requestBuyerId !== input.actor.accountId) {
          throw new AllocationNotFoundError('Allocation was not found.');
        }
      } else if (input.actor.role === 'artisan') {
        if (detail.allocation.workshop.id !== artisanWorkshopId) {
          throw new AllocationNotFoundError('Allocation was not found.');
        }
      }

      return Object.freeze({
        ...detail.allocation,
        recipient_name: detail.recipientName,
        recipient_phone: detail.recipientPhone,
        delivery_address: detail.deliveryAddress,
      });
    };

    return input.tx ? run(input.tx) : this.txRunner.run(run);
  }

  async getAllocationHistory(input: {
    readonly actor: AuthenticatedActor;
    readonly id: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
    readonly tx?: TransactionContext;
  }): Promise<PageResult<AllocationEventDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access allocation history.',
    );

    const allocationId = EntityId.of(input.id, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });
    const artisanWorkshopId = this.resolveReadPrincipalWorkshop(input.actor);

    const run = async (tx: TransactionContext) => {
      await this.authorizeAllocationRead(
        input.actor,
        allocationId,
        artisanWorkshopId,
        tx,
      );
      return this.readQueries.findAllocationEvents(
        { allocationId, page, limit },
        tx,
      );
    };

    const result = input.tx ? await run(input.tx) : await this.txRunner.run(run);
    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  async getAllocationBatches(input: {
    readonly actor: AuthenticatedActor;
    readonly id: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
    readonly tx?: TransactionContext;
  }): Promise<PageResult<AllocationBatchDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access allocation batches.',
    );

    const allocationId = EntityId.of(input.id, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });
    const artisanWorkshopId = this.resolveReadPrincipalWorkshop(input.actor);

    const run = async (tx: TransactionContext) => {
      await this.authorizeAllocationRead(
        input.actor,
        allocationId,
        artisanWorkshopId,
        tx,
      );
      return this.readQueries.findAllocationBatches(
        { allocationId, page, limit },
        tx,
      );
    };

    const result = input.tx ? await run(input.tx) : await this.txRunner.run(run);
    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  async startProduction(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly allocationId: Id;
    readonly expectedAllocationVersion: number;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<AllocationMutationResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot start allocation production.',
      roleDeniedMessage: 'Only artisans can start production on allocations.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const allocationId = EntityId.of(input.allocationId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedAllocationVersion,
      'expected_allocation_version',
    ).value;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<AllocationMutationResult> => {
      const { lockedRequest, lockedAllocation } =
        await this.lockRequestAndAllocation({
          allocationId,
          expectedWorkshopId: workshopId,
          tx,
        });

      const now = input.now ?? new Date();
      const {
        allocation: updatedAllocation,
        updatedRequest,
        allocationLogs,
        requestStatusLog,
      } = lockedAllocation.startProduction({
        request: lockedRequest,
        actorId,
        actorWorkshopId: workshopId,
        expectedVersion,
        now,
      });

      const savedAllocation = await this.allocationRepo.update(
        {
          allocation: updatedAllocation,
          expectedVersion,
          logs: allocationLogs,
        },
        tx,
      );

      const savedRequest =
        requestStatusLog !== null
          ? await this.quoteRequestRepo.update(
              {
                request: updatedRequest,
                expectedVersion: lockedRequest.version,
                statusLogs: [requestStatusLog],
              },
              tx,
            )
          : lockedRequest;

      return Object.freeze({
        allocation: await this.hydrateAllocationDto(savedAllocation, tx),
        currentState: this.toAllocationCurrentState(
          savedRequest,
          savedAllocation,
        ),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async handoverByArtisan(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly allocationId: Id;
    readonly expectedAllocationVersion: number;
    readonly deliveryNote?: string | null;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<AllocationMutationResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot record allocation handover.',
      roleDeniedMessage: 'Only artisans can record handover on allocations.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const allocationId = EntityId.of(input.allocationId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedAllocationVersion,
      'expected_allocation_version',
    ).value;

    if (input.deliveryNote !== undefined && input.deliveryNote !== null) {
      if (typeof input.deliveryNote !== 'string') {
        throw new InvalidTradingInputError(
          'delivery_note must be a string or null.',
          {
            field: 'delivery_note',
            invariant:
              TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
          },
        );
      }
      if (input.deliveryNote.trim().length > MAX_DELIVERY_NOTE_LENGTH) {
        throw new InvalidTradingInputError(
          `delivery_note cannot exceed ${MAX_DELIVERY_NOTE_LENGTH} characters.`,
          {
            field: 'delivery_note',
            invariant:
              TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
          },
        );
      }
    }

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<AllocationMutationResult> => {
      const { lockedRequest, lockedAllocation } =
        await this.lockRequestAndAllocation({
          allocationId,
          expectedWorkshopId: workshopId,
          tx,
        });

      const now = input.now ?? new Date();
      const { allocation: updatedAllocation, log } =
        lockedAllocation.recordArtisanHandover({
          request: lockedRequest,
          actorId,
          actorWorkshopId: workshopId,
          expectedVersion,
          deliveryNote: input.deliveryNote,
          now,
        });

      const savedAllocation = await this.allocationRepo.update(
        {
          allocation: updatedAllocation,
          expectedVersion,
          logs: [log],
        },
        tx,
      );

      return Object.freeze({
        allocation: await this.hydrateAllocationDto(savedAllocation, tx),
        currentState: this.toAllocationCurrentState(
          lockedRequest,
          savedAllocation,
        ),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async handoverByAdmin(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly allocationId: Id;
    readonly expectedAllocationVersion: number;
    readonly reason: string;
    readonly evidence: string;
    readonly actualHandoverAt: Date | string;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<AllocationMutationResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'admin',
      tempPasswordMessage:
        'Temporary password session cannot record admin allocation handover.',
      roleDeniedMessage:
        'Only admins can record handover on behalf of a workshop.',
    });

    const adminId = EntityId.of(input.actor.accountId, 'accountId').value;
    const allocationId = EntityId.of(input.allocationId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedAllocationVersion,
      'expected_allocation_version',
    ).value;

    const reason = this.validateRequiredText(
      input.reason,
      'reason',
      'Admin handover requires a non-empty reason.',
      MAX_ADMIN_HANDOVER_TEXT_LENGTH,
    );
    const evidence = this.validateRequiredText(
      input.evidence,
      'evidence',
      'Admin handover requires non-empty evidence.',
      MAX_ADMIN_HANDOVER_TEXT_LENGTH,
    );
    const parsedActualHandoverAt = parseTradingInstant(
      input.actualHandoverAt,
      'actual_handover_at',
      {
        requireTimezoneOffset: true,
        invariant: TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
        missingMessage: 'actual_handover_at is required.',
      },
    );

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<AllocationMutationResult> => {
      const { lockedRequest, lockedAllocation } =
        await this.lockRequestAndAllocation({
          allocationId,
          tx,
        });

      const now = input.now ?? new Date();
      const { allocation: updatedAllocation, log } =
        lockedAllocation.recordAdminHandover({
          request: lockedRequest,
          adminId,
          expectedVersion,
          reason,
          evidence,
          actualHandoverAt: parsedActualHandoverAt,
          now,
        });

      const savedAllocation = await this.allocationRepo.update(
        {
          allocation: updatedAllocation,
          expectedVersion,
          logs: [log],
        },
        tx,
      );

      return Object.freeze({
        allocation: await this.hydrateAllocationDto(savedAllocation, tx),
        currentState: this.toAllocationCurrentState(
          lockedRequest,
          savedAllocation,
        ),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async confirmDeliveryByBuyer(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<DeliveryConfirmationResult<BuyerRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot confirm delivery.',
      roleDeniedMessage:
        'Only buyers can confirm full delivery on quote requests.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<DeliveryConfirmationResult<BuyerRequestDto>> => {
      // Lock order: QuoteRequest -> Allocation (ordered by id ASC)
      const lockedRequest = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!lockedRequest || lockedRequest.buyer_id !== actorId) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.', {
          entity: 'QuoteRequest',
          id: requestId,
        });
      }

      const lockedAllocations = await this.allocationRepo.lockByRequestId(
        lockedRequest.id,
        tx,
      );

      const now = input.now ?? new Date();
      const { request: updatedRequest, statusLog } =
        lockedRequest.confirmDelivered({
          actorId,
          actorRole: 'buyer',
          expectedVersion,
          allocationStatuses: lockedAllocations.map((a) => a.status),
          now,
        });

      const savedRequest = await this.quoteRequestRepo.update(
        {
          request: updatedRequest,
          expectedVersion,
          statusLogs: [statusLog],
        },
        tx,
      );

      const fallbackConfirmation: DeliveryConfirmationDto = Object.freeze({
        performed_by: Object.freeze({ id: actorId, display_name: null }),
        performed_at: statusLog.created_at.toISOString(),
        is_admin_action: false,
        reason: null,
        evidence: null,
      });

      const detail =
        typeof this.quoteRequestRepo.findDetailById === 'function'
          ? await this.quoteRequestRepo.findDetailById(savedRequest.id, tx)
          : null;

      return Object.freeze({
        request: QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
          detail,
          fallbackEntity: savedRequest,
          now,
          fallbackActorId: actorId,
          fallbackDeliveryConfirmation: fallbackConfirmation,
        }),
        currentState: this.toRequestCurrentState(savedRequest),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async confirmDeliveryByAdmin(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly reason: string;
    readonly evidence: string;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<DeliveryConfirmationResult<AdminRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'admin',
      tempPasswordMessage:
        'Temporary password session cannot confirm delivery on behalf of a buyer.',
      roleDeniedMessage:
        'Only admins can confirm full delivery on behalf of a buyer.',
    });

    const adminId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;

    const reason = this.validateRequiredText(
      input.reason,
      'reason',
      'Admin delivery confirmation requires a non-empty reason.',
      MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH,
    );
    const evidence = this.validateRequiredText(
      input.evidence,
      'evidence',
      'Admin delivery confirmation requires non-empty evidence.',
      MAX_ADMIN_CONFIRM_DELIVERY_TEXT_LENGTH,
    );

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<DeliveryConfirmationResult<AdminRequestDto>> => {
      const lockedRequest = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!lockedRequest) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.', {
          entity: 'QuoteRequest',
          id: requestId,
        });
      }

      const lockedAllocations = await this.allocationRepo.lockByRequestId(
        lockedRequest.id,
        tx,
      );

      const now = input.now ?? new Date();
      const { request: updatedRequest, statusLog } =
        lockedRequest.confirmDelivered({
          actorId: adminId,
          actorRole: 'admin',
          expectedVersion,
          allocationStatuses: lockedAllocations.map((a) => a.status),
          reason,
          evidence,
          now,
        });

      const savedRequest = await this.quoteRequestRepo.update(
        {
          request: updatedRequest,
          expectedVersion,
          statusLogs: [statusLog],
        },
        tx,
      );

      const fallbackConfirmation: DeliveryConfirmationDto = Object.freeze({
        performed_by: Object.freeze({ id: adminId, display_name: null }),
        performed_at: statusLog.created_at.toISOString(),
        is_admin_action: true,
        reason,
        evidence,
      });

      const detail =
        typeof this.quoteRequestRepo.findDetailById === 'function'
          ? await this.quoteRequestRepo.findDetailById(savedRequest.id, tx)
          : null;

      return Object.freeze({
        request: QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
          detail,
          fallbackEntity: savedRequest,
          now,
          fallbackActorId: adminId,
          fallbackDeliveryConfirmation: fallbackConfirmation,
        }),
        currentState: this.toRequestCurrentState(savedRequest),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  private resolveReadPrincipalWorkshop(
    actor: AuthenticatedActor,
  ): Id | undefined {
    if (actor.role === 'artisan') {
      if (!actor.workshopId) {
        throw new TradingPermissionDeniedError(
          'Artisan actor must belong to a workshop.',
        );
      }
      return EntityId.of(actor.workshopId, 'workshopId').value;
    }
    if (actor.role !== 'admin' && actor.role !== 'buyer') {
      throw new TradingPermissionDeniedError('Unauthorized trading role.');
    }
    return undefined;
  }

  private async authorizeAllocationRead(
    actor: AuthenticatedActor,
    allocationId: Id,
    artisanWorkshopId: Id | undefined,
    tx: TransactionContext,
  ): Promise<AllocationDetailRecord | null> {
    const detail = await this.allocationRepo.findDetailById(allocationId, tx);
    if (detail) {
      if (actor.role === 'buyer' && detail.requestBuyerId !== actor.accountId) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }
      if (
        actor.role === 'artisan' &&
        detail.allocation.workshop.id !== artisanWorkshopId
      ) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }
      return detail;
    }

    const allocation = await this.allocationRepo.findById(allocationId, tx);
    if (!allocation) {
      throw new AllocationNotFoundError('Allocation was not found.');
    }
    if (
      actor.role === 'artisan' &&
      allocation.workshop_id !== artisanWorkshopId
    ) {
      throw new AllocationNotFoundError('Allocation was not found.');
    }
    if (actor.role === 'buyer') {
      const request = await this.quoteRequestRepo.findById(
        allocation.request_id,
        tx,
      );
      if (!request || request.buyer_id !== actor.accountId) {
        throw new AllocationNotFoundError('Allocation was not found.');
      }
    }
    return null;
  }

  private async lockRequestAndAllocation(input: {
    readonly allocationId: Id;
    readonly expectedWorkshopId?: Id;
    readonly tx: TransactionContext;
  }): Promise<{
    readonly lockedRequest: QuoteRequest;
    readonly lockedAllocation: Allocation;
  }> {
    const preAllocation = await this.allocationRepo.findById(
      input.allocationId,
      input.tx,
    );
    if (
      !preAllocation ||
      (input.expectedWorkshopId !== undefined &&
        preAllocation.workshop_id !== input.expectedWorkshopId)
    ) {
      throw new AllocationNotFoundError('Allocation was not found.', {
        entity: 'Allocation',
        id: input.allocationId,
      });
    }

    // Canonical lock ordering: QuoteRequest -> Allocation
    const lockedRequest = await this.quoteRequestRepo.lockById(
      preAllocation.request_id,
      input.tx,
    );
    if (!lockedRequest) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${preAllocation.request_id} was not found.`,
        { entity: 'QuoteRequest', id: preAllocation.request_id },
      );
    }

    const lockedAllocation = await this.allocationRepo.lockById(
      input.allocationId,
      input.tx,
    );
    if (
      !lockedAllocation ||
      (input.expectedWorkshopId !== undefined &&
        lockedAllocation.workshop_id !== input.expectedWorkshopId)
    ) {
      throw new AllocationNotFoundError('Allocation was not found.', {
        entity: 'Allocation',
        id: input.allocationId,
      });
    }

    if (lockedAllocation.request_id !== lockedRequest.id) {
      throw new ConcurrencyConflictError(
        `Allocation ${input.allocationId} request reference changed concurrently.`,
        {
          invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
          entity: 'Allocation',
        },
      );
    }

    return { lockedRequest, lockedAllocation };
  }

  private async hydrateAllocationDto(
    savedAllocation: Allocation,
    tx: TransactionContext,
  ): Promise<AllocationDto> {
    const hydratedDetail =
      typeof this.allocationRepo.findDetailById === 'function'
        ? await this.allocationRepo.findDetailById(savedAllocation.id, tx)
        : null;

    if (hydratedDetail) {
      return hydratedDetail.allocation;
    }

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

    return Object.freeze({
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
      traceability_warning: savedAllocation.deriveTraceabilityWarning(
        new Set<string>(),
      ),
    });
  }

  private toAllocationCurrentState(
    request: QuoteRequest,
    allocation: Allocation,
  ): TradingCurrentStateDto {
    return Object.freeze({
      request: Object.freeze({
        id: request.id,
        status: request.status,
        version: request.version,
        cancelled_at: request.cancelled_at
          ? request.cancelled_at.toISOString()
          : null,
      }),
      allocation: Object.freeze({
        id: allocation.id,
        status: allocation.status,
        version: allocation.version,
      }),
    });
  }

  private toRequestCurrentState(request: QuoteRequest): TradingCurrentStateDto {
    return Object.freeze({
      request: Object.freeze({
        id: request.id,
        status: request.status,
        version: request.version,
        cancelled_at: request.cancelled_at
          ? request.cancelled_at.toISOString()
          : null,
      }),
    });
  }

  private validateRequiredText(
    value: unknown,
    field: string,
    emptyMessage: string,
    maxLength: number,
  ): string {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed.length === 0) {
      throw new InvalidTradingInputError(emptyMessage, {
        field,
        invariant: TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
      });
    }
    if (trimmed.length > maxLength) {
      throw new InvalidTradingInputError(
        `${field} cannot exceed ${maxLength} characters.`,
        {
          field,
          invariant:
            TRADING_INVARIANTS.INV_04_ALLOCATION_AND_BATCH_TRACEABILITY,
        },
      );
    }
    return trimmed;
  }
}
