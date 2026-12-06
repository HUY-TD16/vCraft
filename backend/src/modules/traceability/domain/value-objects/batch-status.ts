import { InvalidTraceabilityInputError } from '../errors/traceability-domain.errors';

export const BATCH_STATUSES = ['draft', 'published'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export function assertBatchStatus(value: string): asserts value is BatchStatus {
  if (!BATCH_STATUSES.includes(value as BatchStatus)) {
    throw new InvalidTraceabilityInputError('Batch status must be draft or published.', {
      field: 'status',
    });
  }
}
