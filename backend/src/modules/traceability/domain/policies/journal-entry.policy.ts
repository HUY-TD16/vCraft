import { InvalidTraceabilityStateError } from '../errors/traceability-domain.errors';
import { type BatchStatus } from '../value-objects/batch-status';

export function assertJournalEntryCanBeDeleted(batchStatus: BatchStatus): void {
  if (batchStatus === 'published') {
    throw new InvalidTraceabilityStateError(
      'A journal entry in a published batch cannot be deleted.',
      { entity: 'JournalEntry' },
    );
  }
}
