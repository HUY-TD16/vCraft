import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type {
  AssertBatchInput,
  AssertOwnedBatchesInput,
  BatchAssertionDto,
  GetJournalImageAccessInput,
  JournalImageAccessDto,
  OwnedBatchDto,
} from '../dtos/traceability.dto';

export const TRACEABILITY_CONTRACT = Symbol('TRACEABILITY_CONTRACT');

export interface ITraceabilityContract {
  assertBatch(input: AssertBatchInput, tx: TransactionContext): Promise<BatchAssertionDto>;
  assertOwnedBatches(input: AssertOwnedBatchesInput, tx: TransactionContext): Promise<OwnedBatchDto[]>;
  getJournalImageAccess(input: GetJournalImageAccessInput, tx: TransactionContext): Promise<JournalImageAccessDto>;
}
