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
import {
  type DeliveryMode,
  type DraftQuoteRequestInput,
  EntityId,
  type IneligibleQuoteReason,
  InvalidTradingInputError,
  MAX_CANCEL_REASON_LENGTH,
  QuoteRequest,
  QuoteRequestNotFoundError,
  type RecipientResponseStatus,
  type RequestStatus,
  type RequestUnit,
  TRADING_INVARIANTS,
  TradingPermissionDeniedError,
  Version,
  parseNullableTradingInstant,
} from '../../domain';
import type {
  AdminRequestDto,
  BuyerRequestDto,
  BuyerRequestSummaryDto,
  ContactEventDto,
  InvitedRequestDto,
  QuoteDto,
  RecipientDto,
  RequestEventDto,
  TradingCurrentStateDto,
} from '../dtos/trading-persistence.dtos';
import {
  assertTradingActor,
  assertTradingArtisanWorkshop,
  assertTradingNormalSession,
} from '../helpers/trading-actor.helper';
import { resolveTradingPagination } from '../helpers/trading-pagination.helper';
import {
  ARTISAN_RESPONSE_STATUS_FILTERS,
  ARTISAN_SORT_FIELDS,
  ARTISAN_STATUS_FILTERS,
  BUYER_ADMIN_SORT_FIELDS,
  BUYER_ADMIN_STATUS_FILTERS,
  resolveQuoteRequestListParams,
} from '../helpers/trading-query-filter.helper';
import { QuoteRequestMapper } from '../mappers/quote-request.mapper';
import type { ITradingReadQueries } from '../ports/queries/trading-read.queries.port';
import type {
  IAllocationRepository,
  IQuoteRequestRepository,
  IRequestRecipientRepository,
} from '../ports/repositories/trading-repositories.port';

export interface DraftQuoteRequestFields {
  readonly category_id?: Id | null;
  readonly spec?: string | null;
  readonly quantity?: number | null;
  readonly unit?: RequestUnit | null;
  readonly unit_set_description?: string | null;
  readonly delivery_mode?: DeliveryMode | null;
  readonly delivery_region?: string | null;
  readonly delivery_address?: string | null;
  readonly recipient_name?: string | null;
  readonly recipient_phone?: string | null;
  readonly bidding_deadline?: Date | string | null;
  readonly delivery_deadline?: Date | string | null;
}

export interface ListQuoteRequestsQueryInput {
  readonly page?: number;
  readonly limit?: number;
  readonly status?: RequestStatus | string;
  readonly cancelled?: boolean;
  readonly sort_by?: string;
  readonly order?: 'asc' | 'desc';
  readonly search?: string;
}

export interface ListArtisanQuoteRequestsQueryInput {
  readonly page?: number;
  readonly limit?: number;
  readonly status?: RequestStatus | string;
  readonly response_status?: string;
  readonly sort_by?: string;
  readonly order?: 'asc' | 'desc';
  readonly search?: string;
}

export interface ListAdminQuoteRequestsQueryInput
  extends ListQuoteRequestsQueryInput {
  readonly buyer_id?: string;
  readonly category_id?: string;
}

export interface QuoteRequestMutationResult<TDto = BuyerRequestDto> {
  readonly request: TDto;
  readonly currentState: TradingCurrentStateDto;
}

export class QuoteRequestService {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly quoteRequestRepo: IQuoteRequestRepository,
    private readonly recipientRepo: IRequestRecipientRepository,
    private readonly allocationRepo: IAllocationRepository,
    private readonly readQueries: ITradingReadQueries,
  ) {}

  async createDraft(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly draft: DraftQuoteRequestFields;
  }): Promise<BuyerRequestDto> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot create draft quote requests.',
      roleDeniedMessage: 'Only buyers can create draft quote requests.',
    });

    const now = new Date();
    const biddingDeadline = parseNullableTradingInstant(
      input.draft.bidding_deadline,
      'bidding_deadline',
    );
    const deliveryDeadline = parseNullableTradingInstant(
      input.draft.delivery_deadline,
      'delivery_deadline',
    );

    const { request, statusLog } = QuoteRequest.createDraft({
      id: '1',
      buyer_id: input.actor.accountId,
      draft: {
        category_id: input.draft.category_id ?? null,
        spec: input.draft.spec ?? null,
        quantity: input.draft.quantity ?? null,
        unit: input.draft.unit ?? null,
        unit_set_description: input.draft.unit_set_description ?? null,
        delivery_mode: input.draft.delivery_mode ?? null,
        delivery_region: input.draft.delivery_region ?? null,
        delivery_address: input.draft.delivery_address ?? null,
        recipient_name: input.draft.recipient_name ?? null,
        recipient_phone: input.draft.recipient_phone ?? null,
        bidding_deadline: biddingDeadline ?? null,
        delivery_deadline: deliveryDeadline ?? null,
      },
      now,
    });

    return this.txRunner.run(async (tx) => {
      const saved = await this.quoteRequestRepo.createDraft(
        {
          request,
          statusLog,
          useEntityId: false,
        },
        tx,
      );
      return this.hydrateBuyerOrAdminDto(saved, now, tx);
    });
  }

  async updateDraft(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly draft: DraftQuoteRequestFields;
    readonly tx?: TransactionContext;
  }): Promise<QuoteRequestMutationResult<BuyerRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot update draft quote requests.',
      roleDeniedMessage: 'Only buyers can update draft quote requests.',
    });

    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;

    const d = input.draft;
    const biddingDeadline = parseNullableTradingInstant(
      d.bidding_deadline,
      'bidding_deadline',
    );
    const deliveryDeadline = parseNullableTradingInstant(
      d.delivery_deadline,
      'delivery_deadline',
    );

    const domainDraft: DraftQuoteRequestInput = {
      ...(d.category_id !== undefined && { category_id: d.category_id }),
      ...(d.spec !== undefined && { spec: d.spec }),
      ...(d.quantity !== undefined && { quantity: d.quantity }),
      ...(d.unit !== undefined && { unit: d.unit }),
      ...(d.unit_set_description !== undefined && {
        unit_set_description: d.unit_set_description,
      }),
      ...(d.delivery_mode !== undefined && { delivery_mode: d.delivery_mode }),
      ...(d.delivery_region !== undefined && {
        delivery_region: d.delivery_region,
      }),
      ...(d.delivery_address !== undefined && {
        delivery_address: d.delivery_address,
      }),
      ...(d.recipient_name !== undefined && {
        recipient_name: d.recipient_name,
      }),
      ...(d.recipient_phone !== undefined && {
        recipient_phone: d.recipient_phone,
      }),
      ...(biddingDeadline !== undefined && {
        bidding_deadline: biddingDeadline,
      }),
      ...(deliveryDeadline !== undefined && {
        delivery_deadline: deliveryDeadline,
      }),
    };

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<QuoteRequestMutationResult<BuyerRequestDto>> => {
      const existing = await this.lockOwnedRequest(requestId, actorId, tx);
      const now = new Date();
      const updated = existing.updateDraft({
        buyerId: actorId,
        expectedVersion,
        draft: domainDraft,
        now,
      });

      const saved = await this.quoteRequestRepo.update(
        {
          request: updated,
          expectedVersion,
        },
        tx,
      );

      return {
        request: await this.hydrateBuyerOrAdminDto(saved, now, tx),
        currentState: this.toRequestCurrentState(saved),
      };
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async deleteDraft(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion?: number;
    readonly tx?: TransactionContext;
  }): Promise<void> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot delete draft quote requests.',
      roleDeniedMessage: 'Only buyers can delete draft quote requests.',
    });

    const requestId = EntityId.of(input.requestId, 'id').value;
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;

    const runWithTx = async (tx: TransactionContext): Promise<void> => {
      const quoteRequest = await this.lockOwnedRequest(requestId, actorId, tx);
      quoteRequest.assertCanBeDeletedBy(actorId, input.expectedRequestVersion);

      await this.quoteRequestRepo.deleteDraft(
        {
          requestId: quoteRequest.id,
          buyerId: actorId,
          expectedVersion: quoteRequest.version,
        },
        tx,
      );
    };

    if (input.tx) {
      await runWithTx(input.tx);
      return;
    }
    await this.txRunner.run((tx) => runWithTx(tx));
  }

  async copyQuoteRequest(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
  }): Promise<BuyerRequestDto> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot copy quote requests.',
      roleDeniedMessage: 'Only buyers can copy quote requests.',
    });

    const requestId = EntityId.of(input.requestId, 'id').value;
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;

    return this.txRunner.run(async (tx) => {
      const existing = await this.quoteRequestRepo.findById(requestId, tx);
      if (!existing || existing.buyer_id !== actorId) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const now = new Date();
      const { request, statusLog } = existing.copyAsDraft({
        newId: '1',
        buyerId: actorId,
        now,
      });

      const saved = await this.quoteRequestRepo.createDraft(
        {
          request,
          statusLog,
          useEntityId: false,
        },
        tx,
      );

      return this.hydrateBuyerOrAdminDto(saved, now, tx);
    });
  }

  async updateRecipientContact(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly recipientName?: string;
    readonly recipientPhone?: string;
    readonly tx?: TransactionContext;
  }): Promise<QuoteRequestMutationResult<BuyerRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot update recipient contact information.',
      roleDeniedMessage:
        'Only buyers can update recipient contact information.',
    });

    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;

    if (
      input.recipientName === undefined &&
      input.recipientPhone === undefined
    ) {
      throw new InvalidTradingInputError(
        'At least one of recipient_name or recipient_phone must be provided.',
        { field: 'recipient_name' },
      );
    }

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<QuoteRequestMutationResult<BuyerRequestDto>> => {
      const existing = await this.lockOwnedRequest(requestId, actorId, tx);
      const now = new Date();
      const { request: updated, contactEditHistory } =
        existing.updateRecipientContact({
          buyerId: actorId,
          expectedVersion,
          recipientName: input.recipientName,
          recipientPhone: input.recipientPhone,
          now,
        });

      const saved = await this.quoteRequestRepo.update(
        {
          request: updated,
          expectedVersion,
          contactEditHistory,
        },
        tx,
      );

      return {
        request: await this.hydrateBuyerOrAdminDto(saved, now, tx),
        currentState: this.toRequestCurrentState(saved),
      };
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async closeBidding(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<QuoteRequestMutationResult<BuyerRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage: 'Temporary password session cannot close bidding.',
      roleDeniedMessage: 'Only buyers can close bidding.',
    });

    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;
    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<QuoteRequestMutationResult<BuyerRequestDto>> => {
      const existing = await this.lockOwnedRequest(requestId, actorId, tx);
      const now = input.now ?? new Date();
      const { request: updated, statusLog } = existing.closeBiddingEarly({
        buyerId: actorId,
        expectedVersion,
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

      return {
        request: await this.hydrateBuyerOrAdminDto(saved, now, tx),
        currentState: this.toRequestCurrentState(saved),
      };
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async cancelByBuyer(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly cancelReason?: string | null;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<QuoteRequestMutationResult<BuyerRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot cancel quote requests.',
      roleDeniedMessage:
        'Only buyers can cancel quote requests via the buyer cancel endpoint.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<QuoteRequestMutationResult<BuyerRequestDto>> => {
      const lockedRequest = await this.lockOwnedRequest(requestId, actorId, tx);
      const now = input.now ?? new Date();
      const { request: cancelledRequest, statusLogs } = lockedRequest.cancel({
        actorId,
        actorRole: 'buyer',
        expectedVersion,
        cancelReason: input.cancelReason,
        now,
      });

      const savedRequest = await this.quoteRequestRepo.update(
        {
          request: cancelledRequest,
          expectedVersion,
          statusLogs,
        },
        tx,
      );

      return Object.freeze({
        request: await this.hydrateBuyerOrAdminDto(savedRequest, now, tx),
        currentState: this.toRequestCurrentState(savedRequest),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async cancelByAdmin(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRequestVersion: number;
    readonly cancelReason: string;
    readonly goodsHandlingNote: string;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<QuoteRequestMutationResult<AdminRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'admin',
      tempPasswordMessage:
        'Temporary password session cannot cancel quote requests.',
      roleDeniedMessage:
        'Only admins can cancel post-acceptance quote requests via the admin cancel endpoint.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRequestVersion,
      'expected_request_version',
    ).value;

    const cancelReason = this.validateRequiredText(
      input.cancelReason,
      'cancel_reason',
      'Admin cancellation requires a non-empty cancel_reason.',
      MAX_CANCEL_REASON_LENGTH,
    );
    const goodsHandlingNote = this.validateRequiredText(
      input.goodsHandlingNote,
      'goods_handling_note',
      'Admin cancellation requires a non-empty goods_handling_note.',
      MAX_CANCEL_REASON_LENGTH,
    );

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<QuoteRequestMutationResult<AdminRequestDto>> => {
      const lockedRequest = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!lockedRequest) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.', {
          entity: 'QuoteRequest',
          id: requestId,
        });
      }

      const now = input.now ?? new Date();
      const { request: cancelledRequest, statusLogs } = lockedRequest.cancel({
        actorId,
        actorRole: 'admin',
        expectedVersion,
        cancelReason,
        goodsHandlingNote,
        now,
      });

      const savedRequest = await this.quoteRequestRepo.update(
        {
          request: cancelledRequest,
          expectedVersion,
          statusLogs,
        },
        tx,
      );

      return Object.freeze({
        request: await this.hydrateBuyerOrAdminDto(savedRequest, now, tx),
        currentState: this.toRequestCurrentState(savedRequest),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async listForBuyer(input: {
    readonly actor: AuthenticatedActor;
    readonly query?: ListQuoteRequestsQueryInput;
  }): Promise<PageResult<BuyerRequestSummaryDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage:
        'Temporary password session cannot access quote requests.',
      roleDeniedMessage: 'Only buyers can access their quote requests.',
      checkRoleFirst: true,
    });

    const params = resolveQuoteRequestListParams(input.query ?? {}, {
      allowedSortFields: BUYER_ADMIN_SORT_FIELDS,
      allowedStatusFilters: BUYER_ADMIN_STATUS_FILTERS,
    });

    const result = await this.txRunner.run((tx) =>
      this.quoteRequestRepo.findBuyerQuoteRequests(
        {
          buyerId: input.actor.accountId,
          page: params.page,
          limit: params.limit,
          ...(params.status !== undefined ? { status: params.status } : {}),
          ...(params.cancelled !== undefined
            ? { cancelled: params.cancelled }
            : {}),
          sortBy: params.sortBy,
          order: params.order,
          search: params.search,
          now: new Date(),
        },
        tx,
      ),
    );

    return createPageResult(result.items, result.total, {
      page: params.page,
      limit: params.limit,
    });
  }

  async listForArtisan(input: {
    readonly actor: AuthenticatedActor;
    readonly query?: ListArtisanQuoteRequestsQueryInput;
  }): Promise<PageResult<InvitedRequestDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot access quote requests.',
      roleDeniedMessage:
        'Only artisans can access their invited quote requests.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
      checkRoleFirst: true,
    });

    const query = input.query ?? {};
    const params = resolveQuoteRequestListParams(query, {
      allowedSortFields: ARTISAN_SORT_FIELDS,
      allowedStatusFilters: ARTISAN_STATUS_FILTERS,
    });

    if (
      query.response_status !== undefined &&
      !ARTISAN_RESPONSE_STATUS_FILTERS.has(query.response_status)
    ) {
      throw new InvalidTradingInputError(
        `Invalid response_status filter: ${query.response_status}. Allowed values: ${Array.from(ARTISAN_RESPONSE_STATUS_FILTERS).join(', ')}.`,
        { field: 'response_status' },
      );
    }

    const result = await this.txRunner.run((tx) =>
      this.quoteRequestRepo.findArtisanQuoteRequests(
        {
          workshopId: input.actor.workshopId!,
          page: params.page,
          limit: params.limit,
          ...(params.status !== undefined ? { status: params.status } : {}),
          ...(query.response_status !== undefined
            ? { responseStatus: query.response_status }
            : {}),
          sortBy: params.sortBy,
          order: params.order,
          search: params.search,
          now: new Date(),
        },
        tx,
      ),
    );

    return createPageResult(result.items, result.total, {
      page: params.page,
      limit: params.limit,
    });
  }

  async listForAdmin(input: {
    readonly actor: AuthenticatedActor;
    readonly query?: ListAdminQuoteRequestsQueryInput;
  }): Promise<PageResult<BuyerRequestSummaryDto>> {
    assertTradingActor(input.actor, {
      expectedRole: 'admin',
      tempPasswordMessage:
        'Temporary password session cannot access quote requests.',
      roleDeniedMessage:
        'Only administrators can access all quote requests.',
      checkRoleFirst: true,
    });

    const query = input.query ?? {};
    const params = resolveQuoteRequestListParams(query, {
      allowedSortFields: BUYER_ADMIN_SORT_FIELDS,
      allowedStatusFilters: BUYER_ADMIN_STATUS_FILTERS,
    });

    const buyerId =
      query.buyer_id !== undefined
        ? EntityId.of(query.buyer_id, 'buyer_id').value
        : undefined;
    const categoryId =
      query.category_id !== undefined
        ? EntityId.of(query.category_id, 'category_id').value
        : undefined;

    const result = await this.txRunner.run((tx) =>
      this.quoteRequestRepo.findAdminQuoteRequests(
        {
          ...(buyerId !== undefined ? { buyerId } : {}),
          ...(categoryId !== undefined ? { categoryId } : {}),
          page: params.page,
          limit: params.limit,
          ...(params.status !== undefined ? { status: params.status } : {}),
          ...(params.cancelled !== undefined
            ? { cancelled: params.cancelled }
            : {}),
          sortBy: params.sortBy,
          order: params.order,
          search: params.search,
          now: new Date(),
        },
        tx,
      ),
    );

    return createPageResult(result.items, result.total, {
      page: params.page,
      limit: params.limit,
    });
  }

  async getById(input: {
    readonly actor: AuthenticatedActor;
    readonly id: Id;
    readonly tx?: TransactionContext;
    readonly draftOnly?: boolean;
  }): Promise<BuyerRequestDto | AdminRequestDto | InvitedRequestDto> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access quote requests.',
    );

    const entityId = EntityId.of(input.id, 'id').value;
    const loadDetail = (id: Id, tx?: TransactionContext) => {
      if (
        input.draftOnly &&
        typeof this.quoteRequestRepo.findDraftDetailById === 'function'
      ) {
        return this.quoteRequestRepo.findDraftDetailById(id, tx);
      }
      return this.quoteRequestRepo.findDetailById(id, tx);
    };

    const detail = input.tx
      ? await loadDetail(entityId, input.tx)
      : await this.txRunner.run((tx) => loadDetail(entityId, tx));

    if (!detail) {
      throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
    }

    const now = new Date();

    if (input.actor.role === 'admin') {
      return QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
        detail,
        now,
      });
    }

    if (input.actor.role === 'buyer') {
      if (detail.entity.buyer_id !== input.actor.accountId) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }
      return QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
        detail,
        now,
      });
    }

    if (input.actor.role === 'artisan') {
      const workshopId = assertTradingArtisanWorkshop(
        input.actor,
        'Artisan actor must belong to an active workshop.',
      );
      const recipientItem = detail.recipients.find(
        (r) => r.entity.workshop_id === workshopId,
      );
      if (!recipientItem) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

      const allocationItem = detail.allocations.find(
        (a) => a.entity.workshop_id === workshopId,
      );
      const ownAllocationId = allocationItem ? allocationItem.entity.id : null;

      const ownRecipient: RecipientDto = Object.freeze({
        id: recipientItem.entity.id,
        request_id: recipientItem.entity.request_id,
        workshop: recipientItem.workshop,
        response_status: recipientItem.entity.response_status,
        version: recipientItem.entity.version,
        sent_at: recipientItem.entity.sent_at.toISOString(),
        responded_at: recipientItem.entity.responded_at
          ? recipientItem.entity.responded_at.toISOString()
          : null,
        decline_reason: recipientItem.entity.decline_reason,
        eligibility_labels: Object.freeze([]),
      });

      const quoteItem = detail.quotes.find(
        (q) => q.entity.workshop_id === workshopId,
      );

      let ownQuote: QuoteDto | null = null;
      if (quoteItem) {
        const evaluation = quoteItem.entity.evaluateEligibility({
          request: detail.entity,
          workshopIsActive: quoteItem.workshop.status === 'active',
          now,
        });

        ownQuote = Object.freeze({
          id: quoteItem.entity.id,
          request_id: quoteItem.entity.request_id,
          workshop: quoteItem.workshop,
          unit_price: quoteItem.entity.unit_price,
          max_quantity: quoteItem.entity.max_quantity,
          bid_accept_deadline:
            quoteItem.entity.bid_accept_deadline.toISOString(),
          committed_delivery_at:
            quoteItem.entity.committed_delivery_at.toISOString(),
          status: quoteItem.entity.status,
          version: quoteItem.entity.version,
          withdraw_reason: quoteItem.entity.withdraw_reason,
          withdrawn_at: quoteItem.entity.withdrawn_at
            ? quoteItem.entity.withdrawn_at.toISOString()
            : null,
          is_eligible: evaluation.is_eligible,
          ineligible_reasons: Object.freeze([...evaluation.ineligible_reasons]),
          created_at: quoteItem.entity.created_at.toISOString(),
          updated_at: quoteItem.entity.updated_at.toISOString(),
        });
      }

      return QuoteRequestMapper.toInvitedRequestDto(detail.entity, {
        category: detail.category,
        now,
        ownRecipient,
        ownQuote,
        ownAllocationId,
      });
    }

    throw new TradingPermissionDeniedError('Unauthorized trading role.');
  }

  async listRecipients(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly query?: {
      readonly page?: number;
      readonly limit?: number;
      readonly response_status?: RecipientResponseStatus;
    };
  }): Promise<PageResult<RecipientDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access quote request recipients.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const { quoteRequest, recipientsResult } = await this.txRunner.run(
      async (tx) => {
        const request = await this.quoteRequestRepo.findById(requestId, tx);
        if (!request) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }

        if (input.actor.role === 'buyer') {
          if (request.buyer_id !== input.actor.accountId) {
            throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
          }
        } else if (input.actor.role !== 'admin') {
          throw new TradingPermissionDeniedError(
            'Actor does not have permission to view quote request recipients.',
          );
        }

        const rows = await this.recipientRepo.findRecipientsWithDetails(
          {
            requestId,
            responseStatus: input.query?.response_status,
            page,
            limit,
          },
          tx,
        );

        return { quoteRequest: request, recipientsResult: rows };
      },
    );

    const now = new Date();
    const dtos: RecipientDto[] = recipientsResult.rows.map((row) => {
      const labels: IneligibleQuoteReason[] = [];
      if (quoteRequest.isCancelled()) labels.push('REQUEST_CANCELLED');
      if (quoteRequest.isAcceptedOrBeyond()) labels.push('REQUEST_ACCEPTED');
      if (row.workshop.status === 'suspended') {
        labels.push('WORKSHOP_SUSPENDED');
      }
      if (
        row.entity.response_status === 'withdrawn' ||
        row.quote?.status === 'withdrawn'
      ) {
        labels.push('QUOTE_WITHDRAWN');
      }
      if (
        row.quote &&
        row.quote.status !== 'accepted' &&
        now.getTime() >= row.quote.bid_accept_deadline.getTime()
      ) {
        labels.push('QUOTE_EXPIRED');
      }

      return Object.freeze({
        id: row.entity.id,
        request_id: row.entity.request_id,
        workshop: Object.freeze({
          id: row.workshop.id,
          name: row.workshop.name,
        }),
        response_status: row.entity.response_status,
        version: row.entity.version,
        sent_at: row.entity.sent_at.toISOString(),
        responded_at: row.entity.responded_at
          ? row.entity.responded_at.toISOString()
          : null,
        decline_reason: row.entity.decline_reason,
        eligibility_labels: Object.freeze(Array.from(new Set(labels))),
      });
    });

    return createPageResult(dtos, recipientsResult.totalRecords, {
      page,
      limit,
    });
  }

  async getContactHistory(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
  }): Promise<PageResult<ContactEventDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access contact history.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const result = await this.txRunner.run(async (tx) => {
      const request = await this.quoteRequestRepo.findById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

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
        const allocation = await this.allocationRepo.findByRequestAndWorkshop(
          requestId,
          input.actor.workshopId,
          tx,
        );
        if (!allocation) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }
      } else if (input.actor.role !== 'admin') {
        throw new TradingPermissionDeniedError('Unauthorized trading role.');
      }

      return this.readQueries.findContactEvents(
        { requestId, page, limit },
        tx,
      );
    });

    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  async getStatusHistory(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
  }): Promise<PageResult<RequestEventDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access quote request status history.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const result = await this.txRunner.run(async (tx) => {
      const request = await this.quoteRequestRepo.findById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

      if (input.actor.role === 'buyer') {
        if (request.buyer_id !== input.actor.accountId) {
          throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
        }
      } else if (input.actor.role !== 'admin') {
        throw new TradingPermissionDeniedError('Unauthorized trading role.');
      }

      return this.readQueries.findStatusEvents(
        { requestId, page, limit },
        tx,
      );
    });

    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  private async lockOwnedRequest(
    requestId: Id,
    buyerId: Id,
    tx: TransactionContext,
  ): Promise<QuoteRequest> {
    const existing = await this.quoteRequestRepo.lockById(requestId, tx);
    if (!existing || existing.buyer_id !== buyerId) {
      throw new QuoteRequestNotFoundError(
        `QuoteRequest ${requestId} was not found.`,
        { entity: 'QuoteRequest', id: requestId },
      );
    }
    return existing;
  }

  private async hydrateBuyerOrAdminDto(
    entity: QuoteRequest,
    now: Date,
    tx: TransactionContext,
  ): Promise<BuyerRequestDto> {
    const isDraft = entity.status === 'draft_request';
    if (isDraft && entity.category_id === null) {
      return QuoteRequestMapper.toBuyerRequestDto(entity, {
        category: null,
        now,
        coordinationState: null,
        noValidQuotes: false,
        nearestAcceptDeadline: null,
        deliveryConfirmation: null,
      });
    }

    const detail =
      isDraft && typeof this.quoteRequestRepo.findDraftDetailById === 'function'
        ? await this.quoteRequestRepo.findDraftDetailById(entity.id, tx)
        : typeof this.quoteRequestRepo.findDetailById === 'function'
          ? await this.quoteRequestRepo.findDetailById(entity.id, tx)
          : null;

    return QuoteRequestMapper.fromDetailOrEntityToBuyerOrAdminDto({
      detail,
      fallbackEntity: entity,
      now,
    });
  }

  private toRequestCurrentState(entity: QuoteRequest): TradingCurrentStateDto {
    return Object.freeze({
      request: Object.freeze({
        id: entity.id,
        status: entity.status,
        version: entity.version,
        cancelled_at: entity.cancelled_at
          ? entity.cancelled_at.toISOString()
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
        invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
      });
    }
    if (trimmed.length > maxLength) {
      throw new InvalidTradingInputError(
        `${field} cannot exceed ${maxLength} characters.`,
        {
          field,
          invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
        },
      );
    }
    return trimmed;
  }
}
