import type { Id } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { Batch } from '../../domain/entities/batch.entity';
import type { JournalEditHistory } from '../../domain/entities/journal-edit-history.entity';
import type { JournalEntry } from '../../domain/entities/journal-entry.entity';
import type { ImageDto } from '../../../media/public/dtos/media.dto';

export interface WorkshopNameRef {
  readonly id: Id;
  readonly name: string;
}

export interface AdminBatchRecord {
  readonly batch: Batch;
  readonly workshop: WorkshopNameRef;
}

export interface JournalHistoryRecord {
  readonly history: JournalEditHistory & { readonly id: Id };
  readonly editor: { readonly id: Id; readonly display_name: string | null };
}

export interface BatchDto {
  readonly id: Id;
  readonly name: string;
  readonly status: 'draft' | 'published';
  readonly qr_token: string;
  readonly trace_url: string | null;
  readonly published_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface AdminBatchDto extends BatchDto {
  readonly workshop: WorkshopNameRef;
}

export interface JournalEntryDto {
  readonly id: Id;
  readonly batch_id: Id;
  readonly stage: string;
  readonly performed_at: string;
  readonly notes: string | null;
  readonly images: readonly ImageDto[];
  readonly created_at: string;
  readonly updated_at: string;
}

export interface JournalHistoryDto {
  readonly id: Id;
  readonly journal_entry_id: Id;
  readonly prev_stage: string;
  readonly prev_performed_at: string;
  readonly prev_notes: string | null;
  readonly images: readonly ImageDto[];
  readonly edited_by: { readonly id: Id; readonly display_name: string | null };
  readonly edited_at: string;
}

export interface PublicTraceDto {
  readonly batch_name: string;
  readonly published_at: string;
  readonly updated_at: string;
  readonly workshop: {
    readonly name: string;
    readonly is_profile_available: boolean;
    readonly profile_url: string | null;
  };
  readonly journal_entries: readonly JournalEntryDto[];
  readonly journal_pagination: PageResult<JournalEntryDto>['pagination'];
  readonly disclaimer: string;
}
