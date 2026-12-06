import type {
  TransactionContext,
  TransactionRunner,
} from '../../common/application/ports/transaction-runner';
import type {
  AuthenticatedActor,
  Id,
  TrustedActor,
} from '../../common/application/types/contract-types';
import type { OperationMetadata } from '../../common/application/types/operation-metadata';
import type { ICatalogContract } from '../../modules/catalog/public/contracts/catalog.contract';
import type { IWorkshopContract } from '../../modules/workshops/public/contracts/workshop.contract';
import {
  EntityId,
  InvalidTradingInputError,
  NoEligibleWorkshopError,
  TRADING_INVARIANTS,
  Version,
  assertTradingActor,
  type BuyerRequestDto,
  type ITradingContract,
  type SendRequestContractResult,
  type TradingCurrentStateDto,
} from '../../modules/trading/public';

export interface SendQuoteRequestInput {
  readonly actor: TrustedActor | AuthenticatedActor;
  readonly requestId?: Id;
  readonly id?: Id;
  readonly expectedRequestVersion?: number;
  readonly expected_request_version?: number;
  readonly idempotencyKey?: string;
  readonly idempotencyPayload?: unknown;
  readonly now?: Date;
  readonly tx?: TransactionContext;
}

export interface SendRequestWorkflowResult extends SendRequestContractResult {
  readonly operation?: OperationMetadata<TradingCurrentStateDto>;
}

/**
 * Cross-module workflow coordinating `Trading` (`ITradingContract`), `Catalog`
 * (`ICatalogContract`), and `Workshops` (`IWorkshopContract`) for sending a
 * QuoteRequest (`UC-15`, `BR-12`, `BR-13`, `docs/contracts/backend.md`).
 *
 * Enforces deterministic locking order:
 * `Catalog.findEligibleWorkshopIds` -> `Workshop.lockAndAssertActive` (ascending)
 * -> `Trading.commitSendRequest` (locks `QuoteRequest` -> `Catalog.assertEligibleWorkshops` -> persists).
 */
export class SendRequestWorkflow {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly tradingContract: ITradingContract,
    private readonly catalogContract?: ICatalogContract,
    private readonly workshopContract?: IWorkshopContract,
  ) {}

  async execute(
    input: SendQuoteRequestInput,
  ): Promise<SendRequestWorkflowResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'buyer',
      tempPasswordMessage: 'Temporary password session cannot send quote requests.',
      roleDeniedMessage: 'Only buyers can send quote requests.',
    });

    const rawRequestId = input.requestId ?? input.id;
    if (!rawRequestId) {
      throw new InvalidTradingInputError('requestId is required.', {
        field: 'requestId',
      });
    }
    const requestId = EntityId.of(rawRequestId, 'id').value;

    const rawExpectedVersion =
      input.expectedRequestVersion ?? input.expected_request_version;
    if (rawExpectedVersion === undefined || rawExpectedVersion === null) {
      throw new InvalidTradingInputError(
        'expected_request_version is required for sending a quote request.',
        { field: 'expected_request_version' },
      );
    }
    const expectedVersion = Version.of(
      rawExpectedVersion,
      'expected_request_version',
    ).value;

    if (!this.catalogContract) {
      throw new Error('Catalog contract is required for send-request workflow.');
    }
    if (!this.workshopContract) {
      throw new Error('Workshop contract is required for send-request workflow.');
    }
    if (
      !this.tradingContract.prepareSendRequest ||
      !this.tradingContract.commitSendRequest
    ) {
      throw new Error(
        'ITradingContract must implement prepareSendRequest and commitSendRequest.',
      );
    }

    const catalogContract = this.catalogContract;
    const workshopContract = this.workshopContract;
    const tradingContract = this.tradingContract;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<SendRequestContractResult> => {
      const { categoryId } = await tradingContract.prepareSendRequest!(
        {
          actor: input.actor,
          requestId,
          expectedRequestVersion: expectedVersion,
          now: input.now,
        },
        tx,
      );

      const eligibleWorkshopIds = await catalogContract.findEligibleWorkshopIds(
        { categoryId },
        tx,
      );

      if (!eligibleWorkshopIds || eligibleWorkshopIds.length === 0) {
        throw new NoEligibleWorkshopError(
          'Cannot send QuoteRequest because there are no active public workshops with published products for this category.',
          {
            invariant: TRADING_INVARIANTS.INV_02_DEADLINES_AND_BIDDING_WINDOW,
            entity: 'QuoteRequest',
          },
        );
      }

      const sortedWorkshopIds = EntityId.sortAscending(
        Array.from(new Set(eligibleWorkshopIds)),
      );
      await workshopContract.lockAndAssertActive(sortedWorkshopIds, tx);

      return tradingContract.commitSendRequest!(
        {
          actor: input.actor,
          requestId,
          expectedRequestVersion: expectedVersion,
          expectedCategoryId: categoryId,
          eligibleWorkshopIds: sortedWorkshopIds,
          now: input.now,
          assertEligibleWorkshops: (catId, wsIds, innerTx) =>
            catalogContract.assertEligibleWorkshops(
              { categoryId: catId, workshopIds: wsIds },
              innerTx,
            ),
        },
        tx,
      );
    };

    if (input.tx) {
      return runWithTx(input.tx);
    }

    if (input.idempotencyKey !== undefined) {
      if (!tradingContract.executeIdempotent) {
        throw new Error(
          'ITradingContract must implement executeIdempotent for idempotent send-request execution.',
        );
      }
      const exec = await tradingContract.executeIdempotent<BuyerRequestDto>({
        actor: input.actor,
        idempotencyKey: input.idempotencyKey,
        action: 'send_request',
        objectType: 'QuoteRequest',
        objectId: requestId,
        payload: input.idempotencyPayload ?? {
          expected_request_version: expectedVersion,
        },
        now: input.now,
        execute: async (tx) => {
          const committed = await runWithTx(tx);
          return {
            result: committed.request,
            currentState: committed.currentState,
          };
        },
      });
      return {
        id: exec.data.id,
        status: exec.data.status,
        version: exec.data.version,
        cancelled_at: exec.data.cancelled_at,
        request: exec.data,
        currentState: exec.currentState,
        operation: exec.operation,
      };
    }

    return this.txRunner.run((tx) => runWithTx(tx));
  }
}
