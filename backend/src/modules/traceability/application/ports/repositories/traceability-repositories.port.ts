import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import type { Batch } from '../../../domain/entities/batch.entity';
import type { JournalEditHistory } from '../../../domain/entities/journal-edit-history.entity';
import type { JournalEntry } from '../../../domain/entities/journal-entry.entity';

export const BATCH_REPOSITORY = Symbol('BATCH_REPOSITORY');
export const JOURNAL_ENTRY_REPOSITORY = Symbol('JOURNAL_ENTRY_REPOSITORY');
export const JOURNAL_EDIT_HISTORY_REPOSITORY = Symbol('JOURNAL_EDIT_HISTORY_REPOSITORY');

export interface IBatchRepository {
  /** Persists a draft, ignores the placeholder entity ID and returns the database-generated ID. */
  createDraft(batch: Batch, tx: TransactionContext): Promise<Batch>;
  lockById(batchId: Id, tx: TransactionContext): Promise<Batch | null>;
  update(batch: Batch, tx: TransactionContext): Promise<Batch>;
  countJournalEntries(batchId: Id, tx: TransactionContext): Promise<number>;
}

export interface IJournalEntryRepository {
  /** Persists the entry, ignores the placeholder entity ID and returns the database-generated ID. */
  create(entry: JournalEntry, tx: TransactionContext): Promise<JournalEntry>;
  lockById(entryId: Id, tx: TransactionContext): Promise<JournalEntry | null>;
  update(entry: JournalEntry, tx: TransactionContext): Promise<JournalEntry>;
  delete(entryId: Id, tx: TransactionContext): Promise<void>;
}

export interface IJournalEditHistoryRepository {
  /** Persists a pre-edit snapshot and returns it with its database-generated ID. */
  create(
    history: JournalEditHistory,
    tx: TransactionContext,
  ): Promise<JournalEditHistory & { readonly id: Id }>;
}
