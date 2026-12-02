import { describe, expect, it } from 'vitest';
import {
  AdminBatchQueryDto,
  CreateBatchDto,
  JournalWriteDto,
  PublishBatchDto,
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

  it('validates admin filters and pagination strictly', () => {
    expect(AdminBatchQueryDto.schema.safeParse({ workshop_id: '27', status: 'draft', page: '2', limit: '10' }).success).toBe(true);
    expect(AdminBatchQueryDto.schema.safeParse({ status: 'unknown' }).success).toBe(false);
    expect(AdminBatchQueryDto.schema.safeParse({ page: '0' }).success).toBe(false);
    expect(PublishBatchDto.schema.safeParse({}).success).toBe(true);
    expect(PublishBatchDto.schema.safeParse({ force: true }).success).toBe(false);
  });
});
