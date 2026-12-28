import { describe, expect, it } from 'vitest';
import {
  AdminBatchQueryDto,
  ArtisanBatchQueryDto,
  BatchIdParamsDto,
  CreateBatchDto,
  JournalEntryParamsDto,
  JournalHistoryParamsDto,
  JournalWriteDto,
  PublishBatchDto,
  QrTokenParamsDto,
} from '../../../../src/modules/traceability/adapters/http/dtos/traceability.dto';

describe('Traceability HTTP DTO schemas', () => {
  it('accepts the documented batch name and rejects unknown fields', () => {
    expect(CreateBatchDto.schema.safeParse({ name: 'Lô thử' }).success).toBe(true);
    expect(CreateBatchDto.schema.safeParse({ name: 'Lô thử', workshop_id: '99' }).success).toBe(false);
  });

  it('requires a timestamp with a timezone and between one and ten image IDs', () => {
    const valid = {
      stage: 'Nung gốm',
      performed_at: '2026-12-01T12:00:00.000Z',
      notes: null,
      image_ids: ['101'],
    };
    expect(JournalWriteDto.schema.safeParse(valid).success).toBe(true);
    expect(JournalWriteDto.schema.safeParse({ ...valid, performed_at: '2026-12-01 12:00:00' }).success).toBe(false);
    expect(JournalWriteDto.schema.safeParse({ ...valid, image_ids: [] }).success).toBe(false);
    expect(JournalWriteDto.schema.safeParse({ ...valid, extra: true }).success).toBe(false);
  });

  it('validates artisan and admin filters, pagination, and search length strictly', () => {
    expect(ArtisanBatchQueryDto.schema.parse({ status: 'draft', page: '2', limit: '10' })).toEqual({
      status: 'draft', page: 2, limit: 10,
    });
    expect(ArtisanBatchQueryDto.schema.safeParse({ search: 'a'.repeat(101) }).success).toBe(false);
    expect(AdminBatchQueryDto.schema.safeParse({ workshop_id: '27', status: 'draft', page: '2', limit: '10' }).success).toBe(true);
    expect(AdminBatchQueryDto.schema.safeParse({ search: 'a'.repeat(101) }).success).toBe(false);
    expect(AdminBatchQueryDto.schema.safeParse({ status: 'unknown' }).success).toBe(false);
    expect(AdminBatchQueryDto.schema.safeParse({ page: '0' }).success).toBe(false);
    expect(PublishBatchDto.schema.safeParse({}).success).toBe(true);
    expect(PublishBatchDto.schema.safeParse({ force: true }).success).toBe(false);
  });

  it('validates path param DTOs strictly for positive bigint IDs and QR tokens', () => {
    expect(BatchIdParamsDto.schema.safeParse({ id: '90' }).success).toBe(true);
    expect(BatchIdParamsDto.schema.safeParse({ id: '0' }).success).toBe(false);
    expect(JournalEntryParamsDto.schema.safeParse({ id: '90', entryId: '91' }).success).toBe(true);
    expect(JournalEntryParamsDto.schema.safeParse({ id: '90', entryId: 'abc' }).success).toBe(false);
    expect(JournalHistoryParamsDto.schema.safeParse({ id: '90', entryId: '91', historyId: '92' }).success).toBe(true);
    expect(QrTokenParamsDto.schema.safeParse({ qrToken: 'abc_123-XYZ' }).success).toBe(true);
    expect(QrTokenParamsDto.schema.safeParse({ qrToken: '   ' }).success).toBe(false);
  });
});
