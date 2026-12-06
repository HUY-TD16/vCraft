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
import type { ITraceabilityContract } from '../../modules/traceability/public/contracts/traceability.contract';
import {
  EntityId,
  InvalidTradingInputError,
  Version,
  assertTradingActor,
  type AllocationDto,
  type ITradingContract,
  type LinkBatchItemContractInput,
  type TradingCurrentStateDto,
} from '../../modules/trading/public';

export type LinkBatchItemInput = LinkBatchItemContractInput;

export interface LinkBatchesWorkflowInput {
  readonly actor: AuthenticatedActor | TrustedActor;
  readonly allocationId?: Id;
  readonly id?: Id;
  readonly expectedAllocationVersion?: number;
  readonly expected_allocation_version?: number;
  readonly links: readonly LinkBatchItemInput[];
  readonly idempotencyKey?: string;
  readonly idempotencyPayload?: unknown;
  readonly now?: Date;
  readonly tx?: TransactionContext;
}

export interface LinkBatchesWorkflowResult {
  readonly allocation: AllocationDto;
  readonly currentState: TradingCurrentStateDto;
  readonly operation?: OperationMetadata<TradingCurrentStateDto>;
}

/**
 * Cross-module workflow coordinating `Trading` (`ITradingContract`) and `Traceability`
 * (`ITraceabilityContract`) to replace production batch links on an Artisan's Allocation
 * (`UC-23`, `BR-05`, `BR-09`, `BR-20`, `BR-24`, `BR-26`, `BR-27`, `SEC-06`, `docs/contracts/backend.md`).
 *
 * Enforces deterministic locking order (`data-design.md` §4.2, `architecture-overview.md` §4.2):
 * 1. `QuoteRequest` -> 2. `Allocation` -> 3. `Traceability.assertOwnedBatches` in the same `tx`.
 */
export class LinkBatchesWorkflow {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly tradingContract: ITradingContract,
    private readonly traceabilityContract?: ITraceabilityContract,
  ) {}

  async execute(
    input: LinkBatchesWorkflowInput,
  ): Promise<LinkBatchesWorkflowResult> {
    assertTradingActor(input.actor, {
      expectedRole: 'artisan',
      tempPasswordMessage:
        'Temporary password session cannot link batches to allocations.',
      roleDeniedMessage:
        'Only artisans can link production batches to allocations.',
      requireWorkshop: true,
      workshopDeniedMessage: 'Artisan actor is not associated with any workshop.',
    });

    const rawAllocationId = input.allocationId ?? input.id;
    if (!rawAllocationId) {
      throw new InvalidTradingInputError('allocationId is required.', {
        field: 'id',
      });
    }
    const allocationId = EntityId.of(rawAllocationId, 'id').value;

    const rawExpectedVersion =
      input.expectedAllocationVersion ?? input.expected_allocation_version;
    if (rawExpectedVersion === undefined || rawExpectedVersion === null) {
      throw new InvalidTradingInputError(
        'expected_allocation_version is required to link batches to an allocation.',
        { field: 'expected_allocation_version' },
      );
    }
    const expectedAllocationVersion = Version.of(
      rawExpectedVersion,
      'expected_allocation_version',
    ).value;

    if (
      !this.tradingContract.prepareLinkBatches ||
      !this.tradingContract.commitLinkBatches
    ) {
      throw new Error(
        'ITradingContract must implement prepareLinkBatches and commitLinkBatches.',
      );
    }

    const tradingContract = this.tradingContract;

    const runWithTx = async (
      tx: TransactionContext,
    ): Promise<LinkBatchesWorkflowResult> => {
      const prepared = await tradingContract.prepareLinkBatches!(
        {
          actor: input.actor,
          allocationId,
          expectedAllocationVersion,
          links: input.links,
          now: input.now,
        },
        tx,
      );

      let verifiedBatches: readonly {
        readonly id: Id;
        readonly name: string;
        readonly status: 'draft' | 'published';
        readonly traceUrl: string | null;
        readonly workshopId?: Id;
        readonly workshop_id?: Id;
      }[] = [];

      if (prepared.batchIds.length > 0) {
        if (!this.traceabilityContract) {
          throw new Error(
            'Traceability contract is required for link-batches workflow.',
          );
        }

        const owned = await this.traceabilityContract.assertOwnedBatches(
          {
            batchIds: prepared.batchIds,
            workshopId: prepared.workshopId,
          },
          tx,
        );
        verifiedBatches = Array.isArray(owned) ? owned : [];
      }

      return tradingContract.commitLinkBatches!(
        {
          actor: input.actor,
          allocationId,
          expectedAllocationVersion,
          links: input.links,
          verifiedBatches,
          now: input.now,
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
          'ITradingContract must implement executeIdempotent for idempotent link-batches execution.',
        );
      }
      const exec = await tradingContract.executeIdempotent<AllocationDto>({
        actor: input.actor,
        idempotencyKey: input.idempotencyKey,
        action: 'link_batches',
        objectType: 'Allocation',
        objectId: allocationId,
        payload: input.idempotencyPayload ?? {
          expected_allocation_version: expectedAllocationVersion,
          links: input.links,
        },
        now: input.now,
        execute: async (tx) => {
          const committed = await runWithTx(tx);
          return {
            result: committed.allocation,
            currentState: committed.currentState,
          };
        },
      });
      return {
        allocation: exec.data,
        currentState: exec.currentState,
        operation: exec.operation,
      };
    }

    return this.txRunner.run((tx) => runWithTx(tx));
  }
}
