import {
  InvalidTraceabilityInputError,
  InvalidTraceabilityStateError,
} from '../errors/traceability-domain.errors';
import { assertBatchStatus, type BatchStatus } from '../value-objects/batch-status';

export interface BatchProps {
  readonly id: string;
  readonly workshop_id: string;
  readonly name: string;
  readonly qr_token: string;
  readonly status: BatchStatus;
  readonly published_at: Date | null;
  readonly created_at: Date;
  readonly updated_at: Date;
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

function validName(value: string): string {
  const name = value.trim();
  if (name.length === 0 || name.length > 200) {
    throw new InvalidTraceabilityInputError('Batch name must contain 1 to 200 characters.', {
      field: 'name',
    });
  }
  return name;
}

export class Batch {
  readonly id: string;
  readonly workshop_id: string;
  readonly name: string;
  readonly qr_token: string;
  readonly status: BatchStatus;
  readonly published_at: Date | null;
  readonly created_at: Date;
  readonly updated_at: Date;

  private constructor(props: BatchProps) {
    this.id = positiveId(props.id, 'id');
    this.workshop_id = positiveId(props.workshop_id, 'workshop_id');
    this.name = validName(props.name);
    if (props.qr_token.trim().length === 0 || props.qr_token.length > 64) {
      throw new InvalidTraceabilityInputError('qr_token must contain 1 to 64 characters.', {
        field: 'qr_token',
      });
    }
    assertBatchStatus(props.status);
    this.qr_token = props.qr_token;
    this.status = props.status;
    this.published_at = props.published_at ? validDate(props.published_at, 'published_at') : null;
    this.created_at = validDate(props.created_at, 'created_at');
    this.updated_at = validDate(props.updated_at, 'updated_at');
    if ((this.status === 'draft') !== (this.published_at === null)) {
      throw new InvalidTraceabilityInputError(
        'Draft batches have no published_at; published batches require published_at.',
        { field: 'published_at' },
      );
    }
    Object.freeze(this);
  }

  static reconstitute(props: BatchProps): Batch {
    return new Batch(props);
  }

  rename(name: string, now: Date): Batch {
    if (this.status !== 'draft') {
      throw new InvalidTraceabilityStateError('A published batch cannot be renamed.', {
        entity: 'Batch',
        field: 'name',
      });
    }
    return new Batch({ ...this, name, updated_at: now });
  }

  publish(input: { readonly validJournalEntryCount: number; readonly now: Date }): Batch {
    if (this.status === 'published') return this;
    if (!Number.isInteger(input.validJournalEntryCount) || input.validJournalEntryCount < 1) {
      throw new InvalidTraceabilityStateError(
        'A batch requires at least one valid journal entry before publication.',
        { entity: 'Batch', field: 'journal_entries' },
      );
    }
    const now = validDate(input.now, 'now');
    return new Batch({ ...this, status: 'published', published_at: now, updated_at: now });
  }
}
