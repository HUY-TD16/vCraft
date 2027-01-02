import type { ArtisanBatchFilters } from '../types/traceability.types';

export const traceabilityQueryKeys = {
  all: ['traceability'] as const,
  artisanBatches: (filters: ArtisanBatchFilters) =>
    ['traceability', 'artisan-batches', filters] as const,
  artisanBatch: (batchId: string) => ['traceability', 'artisan-batch', batchId] as const,
  artisanBatchJournal: (batchId: string, page: number, limit: number) =>
    ['traceability', 'artisan-batch-journal', batchId, { page, limit }] as const,
  journalHistory: (batchId: string, entryId: string, page: number, limit: number) =>
    ['traceability', 'journal-history', batchId, entryId, { page, limit }] as const,
  publicTrace: (qrToken: string, page: number, limit: number) =>
    ['traceability', 'public-trace', qrToken, { page, limit }] as const,
};
