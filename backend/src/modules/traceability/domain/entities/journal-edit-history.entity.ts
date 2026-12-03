import { InvalidTraceabilityInputError } from '../errors/traceability-domain.errors';

export interface JournalEditHistoryProps {
  readonly id?: string;
  readonly journal_entry_id: string;
  readonly edited_by: string;
  readonly prev_stage: string;
  readonly prev_performed_at: Date;
  readonly prev_notes: string | null;
  readonly edited_at: Date;
  /** Image IDs are relation rows in JournalHistoryImage, not columns on this model. */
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

export class JournalEditHistory {
  readonly id?: string;
  readonly journal_entry_id: string;
  readonly edited_by: string;
  readonly prev_stage: string;
  readonly prev_performed_at: Date;
  readonly prev_notes: string | null;
  readonly edited_at: Date;
  readonly image_ids: readonly string[];

  private constructor(props: JournalEditHistoryProps) {
    this.id = props.id === undefined ? undefined : positiveId(props.id, 'id');
    this.journal_entry_id = positiveId(props.journal_entry_id, 'journal_entry_id');
    this.edited_by = positiveId(props.edited_by, 'edited_by');
    this.prev_stage = props.prev_stage;
    this.prev_performed_at = validDate(props.prev_performed_at, 'prev_performed_at');
    this.prev_notes = props.prev_notes;
    this.edited_at = validDate(props.edited_at, 'edited_at');
    const imageIds = props.image_ids.map((id) => positiveId(id, 'image_ids'));
    imageIds.sort((left, right) => {
      const leftId = BigInt(left);
      const rightId = BigInt(right);
      return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
    });
    this.image_ids = Object.freeze(imageIds);
    Object.freeze(this);
  }

  static reconstitute(props: JournalEditHistoryProps): JournalEditHistory {
    return new JournalEditHistory(props);
  }
}
