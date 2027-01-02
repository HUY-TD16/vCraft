export type BatchStatus = 'draft' | 'published';

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total_records: number;
  readonly total_pages: number;
}

export interface TraceabilityImage {
  readonly id: string;
  readonly thumbnail_url: string;
  readonly display_url: string;
}

export interface ActorRef {
  readonly id: string;
  readonly display_name: string | null;
}

export interface BatchDto {
  readonly id: string;
  readonly name: string;
  readonly status: BatchStatus;
  readonly qr_token: string;
  readonly trace_url: string | null;
  readonly published_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface JournalEntryDto {
  readonly id: string;
  readonly batch_id: string;
  readonly stage: string;
  readonly performed_at: string;
  readonly notes: string | null;
  readonly images: readonly TraceabilityImage[];
  readonly created_at: string;
  readonly updated_at: string;
}

export interface JournalHistoryDto {
  readonly id: string;
  readonly journal_entry_id: string;
  readonly prev_stage: string;
  readonly prev_performed_at: string;
  readonly prev_notes: string | null;
  readonly images: readonly TraceabilityImage[];
  readonly edited_by: ActorRef;
  readonly edited_at: string;
}

export interface PublicTraceWorkshop {
  readonly name: string;
  readonly is_profile_available: boolean;
  readonly profile_url: string | null;
}

export interface PublicTraceDto {
  readonly batch_name: string;
  readonly published_at: string;
  readonly updated_at: string;
  readonly workshop: PublicTraceWorkshop;
  readonly journal_entries: readonly JournalEntryDto[];
  readonly journal_pagination: PaginationMeta;
  readonly disclaimer: string;
}

export interface ArtisanBatchFilters {
  readonly status?: BatchStatus;
  readonly search?: string;
  readonly page: number;
  readonly limit: number;
}

export interface BatchWriteInput {
  readonly name: string;
}

export interface JournalEntryWriteInput {
  readonly stage: string;
  readonly performed_at: string;
  readonly notes: string | null;
  readonly image_ids: readonly string[];
}

export interface PaginatedResponse<T> {
  readonly data: readonly T[];
  readonly pagination: PaginationMeta;
}

export interface SingleResponse<T> {
  readonly data: T;
}
