import { describe, expect, it } from 'vitest';
import {
  Category,
  Product,
  assertCategoryCanBeDeleted,
  assertProductCanBeDeleted,
  assertProductStatus,
  InvalidCatalogInputError,
  InvalidCatalogStateError,
  CatalogResourceInUseError,
} from '../../../../src/modules/catalog/domain';
import type { ProductProps, ProductWrite } from '../../../../src/modules/catalog/domain/entities/product.entity';

const NOW = new Date('2026-12-03T08:00:00.000Z');
const LATER = new Date('2026-12-04T08:00:00.000Z');

function makeCategory(overrides: Partial<Parameters<typeof Category.reconstitute>[0]> = {}) {
  return Category.reconstitute({
    id: '7',
    name: '  Ấm, chén và cốc  ',
    is_active: true,
    created_at: NOW,
    updated_at: NOW,
    ...overrides,
  });
}

function makeProduct(overrides: Partial<ProductWrite & Pick<ProductProps, 'id' | 'workshop_id' | 'created_at' | 'updated_at'>> = {}) {
  return Product.create({
    id: '11',
    workshop_id: '301',
    batch_id: '901',
    category_id: '7',
    name: '  Bình men rạn  ',
    price: 1250000,
    description: '  Gốm làm thủ công  ',
    image_ids: ['12', '4'],
    created_at: NOW,
    updated_at: NOW,
    ...overrides,
  });
}

function productWrite(overrides: Partial<ProductWrite> = {}): ProductWrite {
  return {
    batch_id: '901',
    category_id: '7',
    name: 'Bình men rạn',
    price: 1250000,
    description: 'Gốm làm thủ công',
    image_ids: ['4', '12'],
    ...overrides,
  };
}

describe('Catalog domain: Category', () => {
  it('trims names and returns immutable renamed/activated entities', () => {
    const category = makeCategory();
    const renamed = category.rename('  Đồ thờ bằng gốm  ', LATER).setActive(false, LATER);

    expect(category.name).toBe('Ấm, chén và cốc');
    expect(category.is_active).toBe(true);
    expect(renamed.name).toBe('Đồ thờ bằng gốm');
    expect(renamed.is_active).toBe(false);
    expect(renamed.updated_at).toEqual(LATER);
    expect(category).not.toBe(renamed);
  });

  it('rejects invalid IDs, names, dates, and non-boolean active state', () => {
    expect(() => makeCategory({ id: '0' })).toThrow(InvalidCatalogInputError);
    expect(() => makeCategory({ name: '   ' })).toThrow(InvalidCatalogInputError);
    expect(() => makeCategory({ name: 'x'.repeat(101) })).toThrow(InvalidCatalogInputError);
    expect(() => makeCategory({ created_at: new Date(Number.NaN) })).toThrow(InvalidCatalogInputError);
    expect(() => makeCategory({ is_active: 'true' as unknown as boolean })).toThrow(InvalidCatalogInputError);
  });

  it('allows deletion only when no product or request references it', () => {
    expect(() => assertCategoryCanBeDeleted(false)).not.toThrow();
    expect(() => assertCategoryCanBeDeleted(true)).toThrow(CatalogResourceInUseError);
  });
});

describe('Catalog domain: Product', () => {
  it('creates a normalized draft with image IDs sorted numerically', () => {
    const product = makeProduct();

    expect(product.status).toBe('draft');
    expect(product.published_at).toBeNull();
    expect(product.name).toBe('Bình men rạn');
    expect(product.description).toBe('Gốm làm thủ công');
    expect(product.image_ids).toEqual(['4', '12']);
  });

  it('rejects invalid IDs, name, VND price, image count, and duplicate images', () => {
    expect(() => makeProduct({ id: '0' })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ name: ' ' })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ name: 'x'.repeat(301) })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ price: 0 })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ price: 1.5 })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ price: 1_000_000_000_000_000 })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ image_ids: Array.from({ length: 11 }, (_, i) => String(i + 1)) })).toThrow(InvalidCatalogInputError);
    expect(() => makeProduct({ image_ids: ['4', '04'] })).toThrow(InvalidCatalogInputError);
  });

  it('validates the persisted status and published_at pairing', () => {
    expect(() => assertProductStatus('removed')).toThrow(InvalidCatalogInputError);
    expect(() => Product.reconstitute({ ...makeProduct(), status: 'published', published_at: null } as ProductProps))
      .toThrow(InvalidCatalogInputError);
    expect(() => Product.reconstitute({ ...makeProduct(), status: 'draft', published_at: NOW } as ProductProps))
      .toThrow(InvalidCatalogInputError);
  });

  it('requires a published batch and at least one image to publish', () => {
    expect(() => makeProduct().publish({ batchStatus: 'draft', now: LATER })).toThrow(InvalidCatalogStateError);
    expect(() => makeProduct({ image_ids: [] }).publish({ batchStatus: 'published', now: LATER }))
      .toThrow(InvalidCatalogStateError);

    const published = makeProduct().publish({ batchStatus: 'published', now: LATER });
    expect(published.status).toBe('published');
    expect(published.published_at).toEqual(LATER);
    expect(published.updated_at).toEqual(LATER);
  });

  it('hides published products and republishes hidden products without changing first publish time', () => {
    const published = makeProduct().publish({ batchStatus: 'published', now: LATER });
    const hidden = published.hide(new Date('2026-12-05T08:00:00.000Z'));
    const republished = hidden.publish({ batchStatus: 'published', now: new Date('2026-12-06T08:00:00.000Z') });

    expect(() => makeProduct().hide(LATER)).toThrow(InvalidCatalogStateError);
    expect(hidden.status).toBe('hidden');
    expect(republished.status).toBe('published');
    expect(republished.published_at).toEqual(LATER);
  });

  it('updates product content but does not move it after its current batch is published', () => {
    const product = makeProduct();
    const updated = product.update({
      write: productWrite({ name: 'Bình mới', image_ids: ['12', '4'] }),
      currentBatchStatus: 'published',
      selectedBatchStatus: 'published',
      now: LATER,
    });
    expect(updated.name).toBe('Bình mới');
    expect(updated.updated_at).toEqual(LATER);
    expect(() => product.update({
      write: productWrite({ batch_id: '902' }),
      currentBatchStatus: 'published',
      selectedBatchStatus: 'draft',
      now: LATER,
    })).toThrow(InvalidCatalogStateError);
  });

  it('keeps published and hidden products publishable when they are edited', () => {
    const published = makeProduct().publish({ batchStatus: 'published', now: LATER });
    expect(() => published.update({
      write: productWrite({ image_ids: [] }),
      currentBatchStatus: 'published',
      selectedBatchStatus: 'published',
      now: new Date('2026-12-05T08:00:00.000Z'),
    })).toThrow(InvalidCatalogStateError);
    expect(() => published.update({
      write: productWrite(),
      currentBatchStatus: 'published',
      selectedBatchStatus: 'draft',
      now: new Date('2026-12-05T08:00:00.000Z'),
    })).toThrow(InvalidCatalogStateError);
  });

  it('allows deleting only unreferenced drafts', () => {
    expect(() => makeProduct().assertCanDelete(false)).not.toThrow();
    expect(() => makeProduct().assertCanDelete(true)).toThrow(CatalogResourceInUseError);
    expect(() => makeProduct().publish({ batchStatus: 'published', now: LATER }).assertCanDelete(false))
      .toThrow(InvalidCatalogStateError);
  });
});
