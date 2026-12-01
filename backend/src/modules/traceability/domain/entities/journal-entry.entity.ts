import { InvalidTraceabilityInputError } from '../errors/traceability-domain.errors';
import { assertJournalEntryCanBeDeleted } from '../policies/journal-entry.policy';
import { type BatchStatus } from '../value-objects/batch-status';
import { JournalEditHistory } from './journal-edit-history.entity';

export const JOURNAL_ENTRY_MAX_IMAGES = 10;

export interface JournalEntryProps {
  readonly id: string;
  readonly batch_id: string;
  readonly performed_by: string;
  readonly stage: string;
  readonly performed_at: Date;
  readonly notes: string | null;
  readonly created_at: Date;
  readonly updated_at: Date;
  /** Current image relation IDs; images are persisted through Media, not JournalEntry columns. */
  readonly image_ids: readonly string[];
}

export interface JournalEntryWrite {
  readonly stage: string;
  readonly performed_at: Date;
  readonly notes: string | null;
  readonly image_ids: readonly string[];
}

function positiveId(value: string, field: string): string {
  if (!/^\d+$/.test(value) || BigInt(value) <= 0n) {
    throw new InvalidTraceabilityInputError(`${field} must be a positive decimal ID.`, { field });
  }
  return BigInt(value).toString();
}

function validDate(value: Date, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new InvalidTraceabilityInputError(`${field} must be a valid Date.`, { field });
  }
  return new Date(value.getTime());
}

function normalizedWrite(value: JournalEntryWrite): JournalEntryWrite {
  const stage = value.stage.trim();
  if (stage.length === 0 || stage.length > 200) {
    throw new InvalidTraceabilityInputError('stage must contain 1 to 200 characters.', {
      field: 'stage',
    });
  }
  const imageIds = value.image_ids.map((id) => positiveId(id, 'image_ids'));
  if (imageIds.length < 1 || imageIds.length > JOURNAL_ENTRY_MAX_IMAGES) {
    throw new InvalidTraceabilityInputError('A journal entry requires 1 to 10 images.', {
      field: 'image_ids',
    });
  }
  if (new Set(imageIds).size !== imageIds.length) {
    throw new InvalidTraceabilityInputError('image_ids cannot contain duplicates.', {
      field: 'image_ids',
    });
  }
  imageIds.sort((left, right) => {
    const leftId = BigInt(left);
    const rightId = BigInt(right);
    return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
  });
  return {
    stage,
    performed_at: validDate(value.performed_at, 'performed_at'),
    notes: value.notes?.trim() || null,
    image_ids: Object.freeze(imageIds),
  };
}

export class JournalEntry {
  readonly id: string;
  readonly batch_id: string;
  readonly performed_by: string;
  readonly stage: string;
  readonly performed_at: Date;
  readonly notes: string | null;
  readonly created_at: Date;
  readonly updated_at: Date;
  readonly image_ids: readonly string[];

  private constructor(props: JournalEntryProps) {
    this.id = positiveId(props.id, 'id');
    this.batch_id = positiveId(props.batch_id, 'batch_id');
    this.performed_by = positiveId(props.performed_by, 'performed_by');
    const write = normalizedWrite(props);
    this.stage = write.stage;
    this.performed_at = write.performed_at;
    this.notes = write.notes;
    this.created_at = validDate(props.created_at, 'created_at');
    this.updated_at = validDate(props.updated_at, 'updated_at');
    this.image_ids = write.image_ids;
    Object.freeze(this);
  }

  static reconstitute(props: JournalEntryProps): JournalEntry {
    return new JournalEntry(props);
  }

  edit(input: {
    readonly write: JournalEntryWrite;
    readonly batchStatus: BatchStatus;
    readonly editedBy: string;
    readonly now: Date;
  }): { readonly entry: JournalEntry; readonly history: JournalEditHistory | null } {
    const write = normalizedWrite(input.write);
    const now = validDate(input.now, 'now');
    const history = input.batchStatus === 'published'
      ? JournalEditHistory.reconstitute({
          journal_entry_id: this.id,
          edited_by: positiveId(input.editedBy, 'editedBy'),
          prev_stage: this.stage,
          prev_performed_at: this.performed_at,
          prev_notes: this.notes,
          edited_at: now,
          image_ids: this.image_ids,
        })
      : null;

    return {
      entry: new JournalEntry({
        ...this,
        ...write,
        updated_at: now,
      }),
      history,
    };
  }

  assertCanDelete(batchStatus: BatchStatus): void {
    assertJournalEntryCanBeDeleted(batchStatus);
  }
}
