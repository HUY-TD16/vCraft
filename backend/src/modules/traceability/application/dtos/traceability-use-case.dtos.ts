import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import type { JournalEntryWrite } from '../../domain/entities/journal-entry.entity';

export interface CreateBatchCommand {
  readonly actor: AuthenticatedActor;
  readonly name: string;
  readonly now?: Date;
}

export interface RenameBatchCommand {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly name: string;
  readonly now?: Date;
}

export interface PublishBatchCommand {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly now?: Date;
}

export interface CreateJournalEntryCommand {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly write: JournalEntryWrite;
  readonly now?: Date;
}

export interface EditJournalEntryCommand {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly entryId: Id;
  readonly write: JournalEntryWrite;
  readonly now?: Date;
}

export interface DeleteJournalEntryCommand {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly entryId: Id;
}
