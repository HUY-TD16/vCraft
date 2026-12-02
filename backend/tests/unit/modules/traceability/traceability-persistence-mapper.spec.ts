import { describe, expect, it } from 'vitest';
import {
  bigintToId,
  idToBigInt,
  toBatchEntity,
  toJournalEditHistoryEntity,
  toJournalEntryEntity,
  toBatchStatus,
} from '../../../../src/modules/traceability/adapters/persistence/mappers/traceability-persistence.mapper';

const NOW = new Date('2026-12-01T10:00:00.000Z');

describe('Traceability persistence mapper', () => {
  it('converts bigint IDs safely at the database boundary', () => {
    expect(idToBigInt('42')).toBe(42n);
    expect(bigintToId(42n)).toBe('42');
    expect(() => idToBigInt('0')).toThrow(RangeError);
    expect(() => idToBigInt('9223372036854775808')).toThrow(RangeError);
  });

  it('maps Batch rows to domain entities and rejects unknown persisted statuses', () => {
    const batch = toBatchEntity({
      id: 5n,
      workshop_id: 7n,
      name: ' Lô kiểm thử ',
      qr_token: 'opaque-qr-token',
      status: 'draft',
      published_at: null,
      created_at: NOW,
      updated_at: NOW,
    });
    expect(batch).toMatchObject({ id: '5', workshop_id: '7', name: 'Lô kiểm thử', status: 'draft' });
    expect(toBatchStatus('published')).toBe('published');
    expect(() => toBatchStatus('unexpected')).toThrow('Unexpected persisted Batch status');
  });

  it('maps JournalEntry image relations to ascending string IDs', () => {
    const entry = toJournalEntryEntity({
      id: 9n,
      batch_id: 5n,
      performed_by: 11n,
      stage: 'Tạo hình',
      performed_at: NOW,
      notes: null,
      created_at: NOW,
      updated_at: NOW,
    }, [12n, 3n]);
    expect(entry.image_ids).toEqual(['3', '12']);
    expect(entry.batch_id).toBe('5');
    expect(() => toJournalEntryEntity({
      id: 9n,
      batch_id: 5n,
      performed_by: 11n,
      stage: 'Tạo hình',
      performed_at: NOW,
      notes: null,
      created_at: NOW,
      updated_at: NOW,
    }, [])).toThrow();
  });

  it('maps the history editor and retained image IDs', () => {
    const history = toJournalEditHistoryEntity({
      id: 15n,
      journal_entry_id: 9n,
      edited_by: 11n,
      prev_stage: 'Tạo hình',
      prev_performed_at: NOW,
      prev_notes: 'Ghi chú cũ',
      edited_at: NOW,
    }, [23n, 4n]);
    expect(history).toMatchObject({ id: '15', journal_entry_id: '9', edited_by: '11', prev_notes: 'Ghi chú cũ' });
    expect(history.image_ids).toEqual(['4', '23']);
  });
});
