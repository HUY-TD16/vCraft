import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../../common/application/types/pagination';
import type { BatchStatus } from '../../../domain/value-objects/batch-status';
import type {
  AdminBatchRecord,
  JournalHistoryRecord,
} from '../../dtos/traceability-query.dtos';
import type { Batch } from '../../../domain/entities/batch.entity';
import type { JournalEntry } from '../../../domain/entities/journal-entry.entity';

export const TRACEABILITY_QUERY_PORT = Symbol('TRACEABILITY_QUERY_PORT');

export interface ITraceabilityQueryPort {
  findArtisanBatches(input: {
    readonly workshopId: Id;
    readonly status?: BatchStatus;
    readonly search?: string;
    readonly page: number;
    readonly limit: number;
  }, tx: TransactionContext): Promise<PageResult<Batch>>;
  findAdminBatches(input: {
    readonly workshopId?: Id;
    readonly status?: BatchStatus;
    readonly search?: string;
    readonly page: number;
    readonly limit: number;
  }, tx: TransactionContext): Promise<PageResult<AdminBatchRecord>>;
  findBatchById(batchId: Id, tx: TransactionContext): Promise<Batch | null>;
  findPublishedBatchByQrToken(qrToken: string, tx: TransactionContext): Promise<Batch | null>;
  /** Orders by performed_at, then id, ascending for a stable timeline. */
  findJournalEntries(input: {
    readonly batchId: Id;
    readonly page: number;
    readonly limit: number;
  }, tx: TransactionContext): Promise<PageResult<JournalEntry>>;
  findJournalEntryById(entryId: Id, tx: TransactionContext): Promise<JournalEntry | null>;
  findJournalHistory(input: {
    readonly entryId: Id;
    readonly page: number;
    readonly limit: number;
  }, tx: TransactionContext): Promise<PageResult<JournalHistoryRecord>>;
  findJournalHistoryById(entryId: Id, historyId: Id, tx: TransactionContext): Promise<JournalHistoryRecord | null>;
  /** Returns max(batch.updated_at, all current journal_entry.updated_at) for the public trace. */
  findLatestTraceUpdateAt(batchId: Id, tx: TransactionContext): Promise<Date>;
}
