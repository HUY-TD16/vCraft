import { describe, expect, it } from 'vitest';
import {
  catalogBigIntToId,
  catalogIdToBigInt,
  catalogProductRecordFromRows,
  categoryFromRow,
  productFromRows,
} from '../../../../src/modules/catalog/adapters/persistence/mappers/catalog-persistence.mapper';

const NOW = new Date('2026-12-03T08:00:00.000Z');

describe('Catalog persistence mapper', () => {
  it('converts canonical decimal IDs to bigint and back, including the PostgreSQL limit', () => {
    expect(catalogIdToBigInt('1')).toBe(1n);
    expect(catalogBigIntToId(9_223_372_036_854_775_807n)).toBe('9223372036854775807');
    for (const id of ['0', '01', '-1', '9223372036854775808', '1x']) {
      expect(() => catalogIdToBigInt(id)).toThrow(RangeError);
    }
  });

  it('maps category timestamps and IDs without changing values', () => {
    const category = categoryFromRow({ id: 7n, name: 'Đồ gốm', is_active: false, created_at: NOW, updated_at: NOW });
    expect(category).toMatchObject({ id: '7', name: 'Đồ gốm', is_active: false, created_at: NOW, updated_at: NOW });
  });

  it('maps a Prisma Decimal-like product and sorts image IDs through the domain entity', () => {
    const product = productFromRows({
      id: 11n, workshop_id: 30n, batch_id: 901n, category_id: 7n, name: 'Bình gốm',
      price: { toNumber: () => 125_000 }, description: null, status: 'draft', published_at: null,
      created_at: NOW, updated_at: NOW,
    }, [12n, 4n]);
    expect(product).toMatchObject({ id: '11', workshop_id: '30', price: 125_000, image_ids: ['4', '12'] });
    expect(() => productFromRows({
      id: 11n, workshop_id: 30n, batch_id: 901n, category_id: 7n, name: 'Bình gốm',
      price: 125_000, description: null, status: 'deleted', published_at: null, created_at: NOW, updated_at: NOW,
    }, [])).toThrow(/Unexpected Catalog product status/);
  });

  it('maps a read model without exposing Prisma row fields', () => {
    const result = catalogProductRecordFromRows({
      id: 11n, workshop_id: 30n, batch_id: 901n, category_id: 7n, name: 'Bình gốm',
      price: 125_000, description: null, status: 'published', published_at: NOW, created_at: NOW, updated_at: NOW,
      category: { id: 7n, name: 'Đồ gốm' }, workshop: { id: 30n, name: 'Xưởng thử' },
      batch: { id: 901n, name: 'Lô 1', status: 'published', qr_token: 'qr-token' },
    }, [18n]);
    expect(result).toEqual({
      product: expect.objectContaining({ id: '11', image_ids: ['18'] }),
      category: { id: '7', name: 'Đồ gốm' },
      workshop: { id: '30', name: 'Xưởng thử' },
      batch: { id: '901', name: 'Lô 1', status: 'published', qr_token: 'qr-token' },
    });
    expect(Object.keys(result)).toEqual(['product', 'category', 'workshop', 'batch']);
  });
});
