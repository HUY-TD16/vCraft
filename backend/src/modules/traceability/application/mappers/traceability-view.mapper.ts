import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, TrustedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { IMediaContract } from '../../../media/public/contracts/media.contract';
import type { Batch } from '../../domain/entities/batch.entity';
import type { JournalEditHistory } from '../../domain/entities/journal-edit-history.entity';
import type { JournalEntry } from '../../domain/entities/journal-entry.entity';
import type {
  AdminBatchDto,
  BatchDto,
  JournalEntryDto,
  JournalHistoryRecord,
  JournalHistoryDto,
  WorkshopNameRef,
} from '../dtos/traceability-query.dtos';

export function toBatchDto(batch: Batch): BatchDto {
  return Object.freeze({
    id: batch.id,
    name: batch.name,
    status: batch.status,
    qr_token: batch.qr_token,
    trace_url: batch.status === 'published' ? `/api/v1/trace/${batch.qr_token}` : null,
    published_at: batch.published_at?.toISOString() ?? null,
    created_at: batch.created_at.toISOString(),
    updated_at: batch.updated_at.toISOString(),
  });
}

export function toAdminBatchDto(batch: Batch, workshop: WorkshopNameRef): AdminBatchDto {
  return Object.freeze({ ...toBatchDto(batch), workshop: Object.freeze({ ...workshop }) });
}

export async function toJournalEntryDto(
  entry: JournalEntry,
  actorOrNull: AuthenticatedActor | TrustedActor | null,
  tx: TransactionContext,
  media: IMediaContract,
): Promise<JournalEntryDto> {
  const images = [];
  for (const imageId of entry.image_ids) {
    const image = await media.getImageDto({
      imageId,
      contextType: 'journal_entry',
      contextId: entry.id,
      historyId: null,
      actorOrNull,
    }, tx);
    if (!image) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    images.push(image);
  }
  return Object.freeze({
    id: entry.id,
    batch_id: entry.batch_id,
    stage: entry.stage,
    performed_at: entry.performed_at.toISOString(),
    notes: entry.notes,
    images: Object.freeze(images),
    created_at: entry.created_at.toISOString(),
    updated_at: entry.updated_at.toISOString(),
  });
}

export async function toJournalHistoryDto(
  record: JournalHistoryRecord,
  actor: AuthenticatedActor,
  tx: TransactionContext,
  media: IMediaContract,
): Promise<JournalHistoryDto> {
  const history: JournalEditHistory & { readonly id: string } = record.history;
  const images = [];
  for (const imageId of history.image_ids) {
    const image = await media.getImageDto({
      imageId,
      contextType: 'journal_entry',
      contextId: history.journal_entry_id,
      historyId: history.id,
      actorOrNull: actor,
    }, tx);
    if (!image) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    images.push(image);
  }
  return Object.freeze({
    id: history.id,
    journal_entry_id: history.journal_entry_id,
    prev_stage: history.prev_stage,
    prev_performed_at: history.prev_performed_at.toISOString(),
    prev_notes: history.prev_notes,
    images: Object.freeze(images),
    edited_by: Object.freeze(record.editor),
    edited_at: history.edited_at.toISOString(),
  });
}
