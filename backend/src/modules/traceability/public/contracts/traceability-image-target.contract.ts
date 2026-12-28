import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../common/application/types/contract-types';

export const TRACEABILITY_IMAGE_TARGET_CONTRACT = Symbol('TRACEABILITY_IMAGE_TARGET_CONTRACT');

export interface ITraceabilityImageTargetContract {
  canManageJournalImageTarget(
    input: { readonly entryId: Id; readonly workshopId: Id },
    tx: TransactionContext,
  ): Promise<boolean>;
}
