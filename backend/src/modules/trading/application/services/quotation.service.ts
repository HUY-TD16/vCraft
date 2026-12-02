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
  ConcurrencyConflictError,
  EntityId,
  type IneligibleQuoteReason,
  InvalidStateTransitionError,
  InvalidTradingInputError,
  MAX_DECLINE_REASON_LENGTH,
  MAX_WITHDRAW_REASON_LENGTH,
  Quantity,
  Quote,
  type QuoteEligibilityEvaluation,
  QuoteRequestNotFoundError,
  type RequestRecipient,
  TRADING_INVARIANTS,
  TradingPermissionDeniedError,
  TradingResourceNotFoundError,
  UnitPrice,
  Version,
  parseTradingInstant,
} from '../../domain';
import type {
  QuoteDto,
  QuoteMutationDto,
  RecipientDto,
  RecipientEventDto,
  TradingCurrentStateDto,
  WorkshopRefDto,
} from '../dtos/trading-persistence.dtos';
import {
  assertTradingActor,
  assertTradingNormalSession,
} from '../helpers/trading-actor.helper';
import { resolveTradingPagination } from '../helpers/trading-pagination.helper';
import type { ITradingReadQueries } from '../ports/queries/trading-read.queries.port';
import type {
  IQuoteRepository,
  IQuoteRequestRepository,
  IRequestRecipientRepository,
} from '../ports/repositories/trading-repositories.port';

export interface DeclineQuoteRequestResult {
  readonly recipient: RecipientDto;
  readonly currentState: TradingCurrentStateDto;
}

export interface SubmitQuoteResult {
  readonly result: QuoteMutationDto;
  readonly currentState: TradingCurrentStateDto;
  readonly created: boolean;
}

export interface WithdrawQuoteResult {
  readonly result: QuoteMutationDto;
  readonly currentState: TradingCurrentStateDto;
}

export class QuotationService {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly quoteRequestRepo: IQuoteRequestRepository,
    private readonly recipientRepo: IRequestRecipientRepository,
    private readonly quoteRepo: IQuoteRepository,
    private readonly readQueries: ITradingReadQueries,
    private readonly workshopContract?: IWorkshopContract,
  ) {}

  async declineRequest(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRecipientVersion: number;
    readonly declineReason?: string | null;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<DeclineQuoteRequestResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot decline quote requests.',
      roleDeniedMessage:
        'Only artisans can decline quote request invitations.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedVersion = Version.of(
      input.expectedRecipientVersion,
      'expected_recipient_version',
    ).value;

    if (input.declineReason !== undefined && input.declineReason !== null) {
      if (typeof input.declineReason !== 'string') {
        throw new InvalidTradingInputError('decline_reason must be a string.', {
          field: 'decline_reason',
        });
      }
      if (input.declineReason.trim().length > MAX_DECLINE_REASON_LENGTH) {
        throw new InvalidTradingInputError(
          `decline_reason cannot exceed ${MAX_DECLINE_REASON_LENGTH} characters.`,
          { field: 'decline_reason' },
        );
      }
    }

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<DeclineQuoteRequestResult> => {
      // Deterministic lock ordering (BR-27, data-design §4.2):
      // 1. QuoteRequest -> 2. RequestRecipient -> 3. Quote
      const request = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const recipient = await this.recipientRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );
      if (!recipient) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const existingQuote = await this.quoteRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );

      const now = input.now ?? new Date();
      const { recipient: declinedRecipient, history } = recipient.decline({
        actorId,
        expectedVersion,
        reason: input.declineReason ?? null,
        requestBiddingOpen: request.isBiddingOpenAt(now),
        requestAcceptedOrCancelled:
          request.isCancelled() ||
          request.isAcceptedOrBeyond() ||
          request.status === 'draft_request',
        now,
      });

      if (existingQuote !== null) {
        throw new InvalidStateTransitionError(
          'Cannot decline invitation after a quote has already been submitted.',
          {
            invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
            entity: 'RequestRecipient',
          },
        );
      }

      const savedRecipient = await this.recipientRepo.update(
        {
          recipient: declinedRecipient,
          expectedVersion,
          history,
        },
        tx,
      );

      const { workshopRef, isActive } =
        await this.resolveWorkshopSummary(workshopId);
      const eligibilityLabels: IneligibleQuoteReason[] = isActive
        ? []
        : ['WORKSHOP_SUSPENDED'];

      return Object.freeze({
        recipient: this.toRecipientDto(
          savedRecipient,
          workshopRef,
          eligibilityLabels,
        ),
        currentState: Object.freeze({
          request: Object.freeze({
            id: request.id,
            status: request.status,
            version: request.version,
            cancelled_at: request.cancelled_at
              ? request.cancelled_at.toISOString()
              : null,
          }),
          recipient: Object.freeze({
            id: savedRecipient.id,
            status: savedRecipient.response_status,
            version: savedRecipient.version,
          }),
        }),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async submitQuote(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRecipientVersion: number;
    readonly expectedQuoteVersion: number | null;
    readonly unitPrice: number;
    readonly maxQuantity: number;
    readonly bidAcceptDeadline: Date | string;
    readonly committedDeliveryAt: Date | string;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<SubmitQuoteResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot submit quotes.',
      roleDeniedMessage:
        'Only artisans can submit quotes for quote requests.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedRecipientVersion = Version.of(
      input.expectedRecipientVersion,
      'expected_recipient_version',
    ).value;
    const expectedQuoteVersion =
      input.expectedQuoteVersion === null
        ? null
        : Version.of(input.expectedQuoteVersion, 'expected_quote_version')
            .value;
    const unitPrice = UnitPrice.of(input.unitPrice, 'unit_price').value;
    const maxQuantity = Quantity.of(input.maxQuantity, 'max_quantity').value;
    const bidAcceptDeadline = parseTradingInstant(
      input.bidAcceptDeadline,
      'bid_accept_deadline',
    );
    const committedDeliveryAt = parseTradingInstant(
      input.committedDeliveryAt,
      'committed_delivery_at',
    );

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<SubmitQuoteResult> => {
      // Mandatory lock ordering (data-design.md §4.2, BR-27):
      // 1. Workshop -> 2. QuoteRequest -> 3. RequestRecipient -> 4. Quote
      if (this.workshopContract) {
        await this.workshopContract.lockAndAssertActive([workshopId], tx);
      }

      const request = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const recipient = await this.recipientRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );
      if (!recipient) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const existingQuote = await this.quoteRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );

      recipient.assertVersionMatches(expectedRecipientVersion);

      if (existingQuote === null && expectedQuoteVersion !== null) {
        throw new ConcurrencyConflictError(
          'expected_quote_version must be null when submitting an initial quote.',
          {
            invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
            entity: 'Quote',
          },
        );
      }

      if (existingQuote !== null && expectedQuoteVersion === null) {
        throw new ConcurrencyConflictError(
          'expected_quote_version must match the existing quote version when editing or resubmitting.',
          {
            invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
            entity: 'Quote',
          },
        );
      }

      if (request.status === 'draft_request') {
        throw new InvalidStateTransitionError(
          'Cannot submit a quote for a draft QuoteRequest.',
          {
            invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
            entity: 'QuoteRequest',
          },
        );
      }

      const now = input.now ?? new Date();
      let savedQuote: Quote;
      let updatedRecipient: RequestRecipient;
      let created: boolean;

      if (existingQuote === null) {
        const submission = Quote.submitNew({
          id: '1',
          request,
          recipient,
          actorId,
          workshopIsActive: true,
          unitPrice,
          maxQuantity,
          bidAcceptDeadline,
          committedDeliveryAt,
          now,
        });

        savedQuote = await this.quoteRepo.create(
          {
            quote: submission.quote,
            recipient: submission.recipient,
            recipientHistory: submission.recipientHistory,
            useEntityId: false,
          },
          tx,
        );
        updatedRecipient = submission.recipient;
        created = true;
      } else {
        const updated = existingQuote.updateOrResubmit({
          request,
          recipient,
          actorId,
          expectedQuoteVersion: expectedQuoteVersion!,
          workshopIsActive: true,
          unitPrice,
          maxQuantity,
          bidAcceptDeadline,
          committedDeliveryAt,
          now,
        });

        savedQuote = await this.quoteRepo.update(
          {
            quote: updated.quote,
            expectedVersion: expectedQuoteVersion!,
            recipient: updated.recipient,
            recipientHistory: updated.recipientHistory,
          },
          tx,
        );
        updatedRecipient = updated.recipient;
        created = false;
      }

      const { request: finalRequest, statusLog } =
        request.recordFirstQuoteReceived({ actorId, now });
      const persistedRequest =
        statusLog !== null
          ? await this.quoteRequestRepo.update(
              {
                request: finalRequest,
                expectedVersion: request.version,
                statusLogs: [statusLog],
              },
              tx,
            )
          : finalRequest;

      const { workshopRef } = await this.resolveWorkshopSummary(workshopId);
      const eligibility = savedQuote.evaluateEligibility({
        request: persistedRequest,
        workshopIsActive: true,
        now,
      });

      const quoteDto = this.toQuoteDto(savedQuote, workshopRef, eligibility);
      const recipientDto = this.toRecipientDto(
        updatedRecipient,
        workshopRef,
        [],
      );

      return Object.freeze({
        result: Object.freeze({
          quote: quoteDto,
          recipient: recipientDto,
        }),
        currentState: Object.freeze({
          request: Object.freeze({
            id: persistedRequest.id,
            status: persistedRequest.status,
            version: persistedRequest.version,
            cancelled_at: persistedRequest.cancelled_at
              ? persistedRequest.cancelled_at.toISOString()
              : null,
          }),
          recipient: Object.freeze({
            id: updatedRecipient.id,
            status: updatedRecipient.response_status,
            version: updatedRecipient.version,
          }),
          quote: Object.freeze({
            id: savedQuote.id,
            status: savedQuote.status,
            version: savedQuote.version,
          }),
        }),
        created,
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async withdrawQuote(input: {
    readonly actor: AuthenticatedActor | TrustedActor;
    readonly requestId: Id;
    readonly expectedRecipientVersion: number;
    readonly expectedQuoteVersion: number;
    readonly withdrawReason: string;
    readonly now?: Date;
    readonly tx?: TransactionContext;
  }): Promise<WithdrawQuoteResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot withdraw quotes.',
      roleDeniedMessage:
        'Only artisans can withdraw quotes for quote requests.',
      requireWorkshop: true,
      workshopDeniedMessage:
        'Artisan actor is not associated with any workshop.',
    });

    const actorId = EntityId.of(input.actor.accountId, 'accountId').value;
    const workshopId = EntityId.of(input.actor.workshopId, 'workshopId').value;
    const requestId = EntityId.of(input.requestId, 'id').value;
    const expectedRecipientVersion = Version.of(
      input.expectedRecipientVersion,
      'expected_recipient_version',
    ).value;
    const expectedQuoteVersion = Version.of(
      input.expectedQuoteVersion,
      'expected_quote_version',
    ).value;

    const trimmedWithdrawReason =
      typeof input.withdrawReason === 'string'
        ? input.withdrawReason.trim()
        : '';
    if (trimmedWithdrawReason.length === 0) {
      throw new InvalidTradingInputError(
        'withdraw_reason is required when withdrawing a quote.',
        { field: 'withdraw_reason' },
      );
    }
    if (trimmedWithdrawReason.length > MAX_WITHDRAW_REASON_LENGTH) {
      throw new InvalidTradingInputError(
        `withdraw_reason cannot exceed ${MAX_WITHDRAW_REASON_LENGTH} characters.`,
        { field: 'withdraw_reason' },
      );
    }

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<WithdrawQuoteResult> => {
      // Lock order: QuoteRequest -> RequestRecipient -> Quote
      // BR-15 / UC-16: NEVER lockAndAssertActive because suspended workshops may withdraw.
      const request = await this.quoteRequestRepo.lockById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const recipient = await this.recipientRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );
      if (!recipient) {
        throw new QuoteRequestNotFoundError(
          `QuoteRequest ${requestId} was not found.`,
          { entity: 'QuoteRequest', id: requestId },
        );
      }

      const existingQuote = await this.quoteRepo.lockByRequestAndWorkshop(
        requestId,
        workshopId,
        tx,
      );

      recipient.assertVersionMatches(expectedRecipientVersion);
      request.assertNotCancelled();
      if (request.status === 'draft_request' || request.isAcceptedOrBeyond()) {
        throw new InvalidStateTransitionError(
          `Cannot withdraw a quote when QuoteRequest is in "${request.status}" status.`,
          {
            invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
            entity: 'QuoteRequest',
          },
        );
      }

      if (existingQuote === null) {
        throw new InvalidStateTransitionError(
          'Only an active quote can be withdrawn.',
          {
            invariant: TRADING_INVARIANTS.INV_01_STATE_MACHINE_AND_CANCELLATION,
            entity: 'Quote',
          },
        );
      }

      const now = input.now ?? new Date();
      const withdrawn = existingQuote.withdraw({
        request,
        recipient,
        actorId,
        expectedQuoteVersion,
        withdrawReason: trimmedWithdrawReason,
        now,
      });

      const savedQuote = await this.quoteRepo.update(
        {
          quote: withdrawn.quote,
          expectedVersion: expectedQuoteVersion,
          recipient: withdrawn.recipient,
          recipientHistory: withdrawn.recipientHistory,
        },
        tx,
      );

      const { workshopRef, isActive } =
        await this.resolveWorkshopSummary(workshopId);
      const eligibility = savedQuote.evaluateEligibility({
        request,
        workshopIsActive: isActive,
        now,
      });
      const ineligibleReasons = Object.freeze([
        ...eligibility.ineligible_reasons,
      ]);

      const quoteDto = this.toQuoteDto(savedQuote, workshopRef, eligibility);
      const recipientDto = this.toRecipientDto(
        withdrawn.recipient,
        workshopRef,
        ineligibleReasons,
      );

      return Object.freeze({
        result: Object.freeze({
          quote: quoteDto,
          recipient: recipientDto,
        }),
        currentState: Object.freeze({
          request: Object.freeze({
            id: request.id,
            status: request.status,
            version: request.version,
            cancelled_at: request.cancelled_at
              ? request.cancelled_at.toISOString()
              : null,
          }),
          recipient: Object.freeze({
            id: withdrawn.recipient.id,
            status: withdrawn.recipient.response_status,
            version: withdrawn.recipient.version,
          }),
          quote: Object.freeze({
            id: savedQuote.id,
            status: savedQuote.status,
            version: savedQuote.version,
          }),
        }),
      });
    };

    return input.tx
      ? runWithTx(input.tx)
      : this.txRunner.run((tx) => runWithTx(tx));
  }

  async listQuotes(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
  }): Promise<PageResult<QuoteDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access quote request quotes.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const { quoteRequest, quotesResult } = await this.txRunner.run(
      async (tx) => {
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
          const recipient = await this.recipientRepo.findByRequestAndWorkshop(
            requestId,
            workshopId,
            tx,
          );
          if (!recipient) {
            throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
          }
          scopedWorkshopId = workshopId;
        } else if (input.actor.role !== 'admin') {
          throw new TradingPermissionDeniedError('Unauthorized trading role.');
        }

        const queryResult = await this.quoteRepo.findQuotesWithDetails(
          {
            requestId,
            workshopId: scopedWorkshopId,
            page,
            limit,
          },
          tx,
        );

        return { quoteRequest: request, quotesResult: queryResult };
      },
    );

    const now = new Date();
    const dtos: readonly QuoteDto[] = quotesResult.rows.map((item) => {
      const evaluation = item.entity.evaluateEligibility({
        request: quoteRequest,
        workshopIsActive: item.workshop.status === 'active',
        now,
      });

      return this.toQuoteDto(
        item.entity,
        Object.freeze({ id: item.workshop.id, name: item.workshop.name }),
        evaluation,
      );
    });

    return createPageResult(dtos, quotesResult.totalRecords, { page, limit });
  }

  async getRecipientResponseHistory(input: {
    readonly actor: AuthenticatedActor;
    readonly requestId: Id;
    readonly recipientId: Id;
    readonly query?: { readonly page?: number; readonly limit?: number };
  }): Promise<PageResult<RecipientEventDto>> {
    assertTradingNormalSession(
      input.actor,
      'Temporary password session cannot access recipient response history.',
    );

    const requestId = EntityId.of(input.requestId, 'id').value;
    const recipientId = EntityId.of(input.recipientId, 'recipientId').value;
    const { page, limit } = resolveTradingPagination({ query: input.query });

    const result = await this.txRunner.run(async (tx) => {
      const request = await this.quoteRequestRepo.findById(requestId, tx);
      if (!request) {
        throw new QuoteRequestNotFoundError('QuoteRequest was not found.');
      }

      let artisanWorkshopId: string | undefined;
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
        artisanWorkshopId = EntityId.of(
          input.actor.workshopId,
          'workshopId',
        ).value;
      } else if (input.actor.role !== 'admin') {
        throw new TradingPermissionDeniedError('Unauthorized trading role.');
      }

      const recipient = await this.recipientRepo.findById(recipientId, tx);
      if (!recipient || recipient.request_id !== requestId) {
        throw new TradingResourceNotFoundError(
          'Recipient was not found for this quote request.',
          { entity: 'RequestRecipient', id: recipientId },
        );
      }

      if (
        input.actor.role === 'artisan' &&
        recipient.workshop_id !== artisanWorkshopId
      ) {
        throw new TradingResourceNotFoundError(
          'Recipient was not found for this quote request.',
          { entity: 'RequestRecipient', id: recipientId },
        );
      }

      return this.readQueries.findRecipientResponseEvents(
        { recipientId, page, limit },
        tx,
      );
    });

    return createPageResult(result.rows, result.totalRecords, { page, limit });
  }

  private async resolveWorkshopSummary(workshopId: Id): Promise<{
    readonly workshopRef: WorkshopRefDto;
    readonly isActive: boolean;
  }> {
    let workshopRef: WorkshopRefDto = Object.freeze({
      id: workshopId,
      name: '',
    });
    let isActive = true;

    if (this.workshopContract) {
      const summary =
        await this.workshopContract.getWorkshopSummary(workshopId);
      if (summary) {
        workshopRef = Object.freeze({
          id: summary.id,
          name: summary.name,
        });
        isActive = summary.status === 'active';
      }
    }

    return { workshopRef, isActive };
  }

  private toQuoteDto(
    quote: Quote,
    workshopRef: WorkshopRefDto,
    eligibility: QuoteEligibilityEvaluation,
  ): QuoteDto {
    return Object.freeze({
      id: quote.id,
      request_id: quote.request_id,
      workshop: workshopRef,
      unit_price: quote.unit_price,
      max_quantity: quote.max_quantity,
      bid_accept_deadline: quote.bid_accept_deadline.toISOString(),
      committed_delivery_at: quote.committed_delivery_at.toISOString(),
      status: quote.status,
      version: quote.version,
      withdraw_reason: quote.withdraw_reason,
      withdrawn_at: quote.withdrawn_at
        ? quote.withdrawn_at.toISOString()
        : null,
      is_eligible: eligibility.is_eligible,
      ineligible_reasons: Object.freeze([...eligibility.ineligible_reasons]),
      created_at: quote.created_at.toISOString(),
      updated_at: quote.updated_at.toISOString(),
    });
  }

  private toRecipientDto(
    recipient: RequestRecipient,
    workshopRef: WorkshopRefDto,
    eligibilityLabels: readonly IneligibleQuoteReason[],
  ): RecipientDto {
    return Object.freeze({
      id: recipient.id,
      request_id: recipient.request_id,
      workshop: workshopRef,
      response_status: recipient.response_status,
      version: recipient.version,
      sent_at: recipient.sent_at.toISOString(),
      responded_at: recipient.responded_at
        ? recipient.responded_at.toISOString()
        : null,
      decline_reason: recipient.decline_reason,
      eligibility_labels: Object.freeze([...eligibilityLabels]),
    });
  }
}
