import { apiClient } from '@/lib/api-client';
import type {
  ArtisanBatchFilters,
  BatchDto,
  BatchWriteInput,
  JournalEntryDto,
  JournalEntryWriteInput,
  JournalHistoryDto,
  PaginatedResponse,
  PublicTraceDto,
  SingleResponse,
} from '../types/traceability.types';

export function buildArtisanBatchesQuery(filters: ArtisanBatchFilters): string {
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', String(filters.limit));
  if (filters.status) params.set('status', filters.status);
  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) params.set('search', trimmedSearch.slice(0, 100));
  return params.toString();
}

export function listArtisanBatches(
  filters: ArtisanBatchFilters,
): Promise<PaginatedResponse<BatchDto>> {
  return apiClient.get<PaginatedResponse<BatchDto>>(
    `/artisan/batches?${buildArtisanBatchesQuery(filters)}`,
  );
}

export function createArtisanBatch(input: BatchWriteInput): Promise<SingleResponse<BatchDto>> {
  return apiClient.post<SingleResponse<BatchDto>>('/artisan/batches', input);
}

export function getArtisanBatch(id: string): Promise<SingleResponse<BatchDto>> {
  return apiClient.get<SingleResponse<BatchDto>>(`/artisan/batches/${encodeURIComponent(id)}`);
}

export function renameArtisanBatch(
  id: string,
  input: BatchWriteInput,
): Promise<SingleResponse<BatchDto>> {
  return apiClient.put<SingleResponse<BatchDto>>(
    `/artisan/batches/${encodeURIComponent(id)}`,
    input,
  );
}

export function publishArtisanBatch(id: string): Promise<SingleResponse<BatchDto>> {
  return apiClient.post<SingleResponse<BatchDto>>(
    `/artisan/batches/${encodeURIComponent(id)}/publish`,
    {},
  );
}

export function listArtisanBatchJournal(
  batchId: string,
  page: number,
  limit: number,
): Promise<PaginatedResponse<JournalEntryDto>> {
  return apiClient.get<PaginatedResponse<JournalEntryDto>>(
    `/artisan/batches/${encodeURIComponent(batchId)}/journal?page=${page}&limit=${limit}&sort_by=performed_at`,
  );
}

export function createJournalEntry(
  batchId: string,
  input: JournalEntryWriteInput,
): Promise<SingleResponse<JournalEntryDto>> {
  return apiClient.post<SingleResponse<JournalEntryDto>>(
    `/artisan/batches/${encodeURIComponent(batchId)}/journal`,
    input,
  );
}

export function updateJournalEntry(
  batchId: string,
  entryId: string,
  input: JournalEntryWriteInput,
): Promise<SingleResponse<JournalEntryDto>> {
  return apiClient.put<SingleResponse<JournalEntryDto>>(
    `/artisan/batches/${encodeURIComponent(batchId)}/journal/${encodeURIComponent(entryId)}`,
    input,
  );
}

export function deleteJournalEntry(batchId: string, entryId: string): Promise<void> {
  return apiClient.delete(
    `/artisan/batches/${encodeURIComponent(batchId)}/journal/${encodeURIComponent(entryId)}`,
  );
}

export function listJournalEntryHistory(
  batchId: string,
  entryId: string,
  page: number,
  limit: number,
): Promise<PaginatedResponse<JournalHistoryDto>> {
  return apiClient.get<PaginatedResponse<JournalHistoryDto>>(
    `/batches/${encodeURIComponent(batchId)}/journal/${encodeURIComponent(entryId)}/history?page=${page}&limit=${limit}`,
  );
}

export function getPublicTrace(
  qrToken: string,
  page: number,
  limit: number,
): Promise<SingleResponse<PublicTraceDto>> {
  return apiClient.get<SingleResponse<PublicTraceDto>>(
    `/trace/${encodeURIComponent(qrToken)}?page=${page}&limit=${limit}`,
  );
}
