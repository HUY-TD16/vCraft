import type { Id, TrustedActor } from '../../../../common/application/types/contract-types';

/** Statuses that a module consumer may rely on when checking a production batch. */
export type TraceabilityBatchStatus = 'draft' | 'published';

export interface AssertBatchInput {
  readonly batchId: Id;
  readonly workshopId: Id;
  readonly requirePublished: boolean;
}

export interface BatchAssertionDto {
  readonly id: Id;
  readonly workshopId: Id;
  readonly status: TraceabilityBatchStatus;
}

export interface AssertOwnedBatchesInput {
  readonly batchIds: readonly Id[];
  readonly workshopId: Id;
}

export interface OwnedBatchDto {
  readonly id: Id;
  readonly name: string;
  readonly status: TraceabilityBatchStatus;
  readonly traceUrl: string | null;
}

export interface GetJournalImageAccessInput {
  readonly entryId: Id;
  readonly imageId: Id;
  readonly historyId: Id | null;
  readonly actorOrNull: TrustedActor | null;
}

export interface JournalImageAccessDto {
  readonly canRead: boolean;
}
