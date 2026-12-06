import type { Id } from '../../../../../common/application/types/contract-types';
import type { Batch } from '../../../domain/entities/batch.entity';
import { Batch as BatchEntity } from '../../../domain/entities/batch.entity';
import { JournalEditHistory } from '../../../domain/entities/journal-edit-history.entity';
import { JournalEntry } from '../../../domain/entities/journal-entry.entity';
import type { BatchStatus } from '../../../domain/value-objects/batch-status';

export function idToBigInt(value: Id): bigint {
  if (!/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new RangeError('Invalid ID');
  }
  return BigInt(value);
}

export function bigintToId(value: bigint): Id {
  return value.toString();
}

export function toBatchStatus(value: string): BatchStatus {
  if (value !== 'draft' && value !== 'published') {
    throw new Error('Unexpected persisted Batch status');
  }
  return value;
}

export function toBatchEntity(row: {
  id: bigint;
  workshop_id: bigint;
  name: string;
  qr_token: string;
  status: string;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
}): Batch {
  return BatchEntity.reconstitute({
    ...row,
    id: bigintToId(row.id),
    workshop_id: bigintToId(row.workshop_id),
    status: toBatchStatus(row.status),
  });
}

export function toJournalEntryEntity(
  row: {
    id: bigint;
    batch_id: bigint;
    performed_by: bigint;
    stage: string;
    performed_at: Date;
    notes: string | null;
    created_at: Date;
    updated_at: Date;
  },
  imageIds: readonly bigint[],
): JournalEntry {
  return JournalEntry.reconstitute({
    ...row,
    id: bigintToId(row.id),
    batch_id: bigintToId(row.batch_id),
    performed_by: bigintToId(row.performed_by),
    image_ids: imageIds.map(bigintToId),
  });
}

export function toJournalEditHistoryEntity(
  row: {
    id: bigint;
    journal_entry_id: bigint;
    edited_by: bigint;
    prev_stage: string;
    prev_performed_at: Date;
    prev_notes: string | null;
    edited_at: Date;
  },
  imageIds: readonly bigint[],
): JournalEditHistory & { readonly id: Id } {
  return JournalEditHistory.reconstitute({
    ...row,
    id: bigintToId(row.id),
    journal_entry_id: bigintToId(row.journal_entry_id),
    edited_by: bigintToId(row.edited_by),
    image_ids: imageIds.map(bigintToId),
  }) as JournalEditHistory & { readonly id: Id };
}
