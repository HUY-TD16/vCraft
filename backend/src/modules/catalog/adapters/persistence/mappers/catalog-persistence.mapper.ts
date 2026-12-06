import type { Id } from '../../../../../common/application/types/contract-types';
import { Category } from '../../../domain/entities/category.entity';
import { Product } from '../../../domain/entities/product.entity';
import type { CatalogProductRecord } from '../../../application/dtos/catalog-use-case.dtos';

const MAX_BIGINT = 9_223_372_036_854_775_807n;
const ID_PATTERN = /^[1-9][0-9]{0,18}$/;

export function catalogIdToBigInt(id: Id): bigint {
  if (!ID_PATTERN.test(id)) throw new RangeError('Invalid Catalog ID');
  const value = BigInt(id);
  if (value > MAX_BIGINT) throw new RangeError('Invalid Catalog ID');
  return value;
}

export function catalogBigIntToId(id: bigint): Id { return id.toString(); }

export function categoryFromRow(row: {
  id: bigint; name: string; is_active: boolean; created_at: Date; updated_at: Date;
}): Category {
  return Category.reconstitute({
    id: catalogBigIntToId(row.id), name: row.name, is_active: row.is_active,
    created_at: row.created_at, updated_at: row.updated_at,
  });
}

export function productFromRows(
  product: {
    id: bigint; workshop_id: bigint; batch_id: bigint; category_id: bigint; name: string;
    price: { toNumber(): number } | number; description: string | null; status: string;
    published_at: Date | null; created_at: Date; updated_at: Date;
  },
  imageIds: readonly bigint[],
): Product {
  if (product.status !== 'draft' && product.status !== 'published' && product.status !== 'hidden') {
    throw new Error(`Unexpected Catalog product status: ${product.status}`);
  }
  return Product.reconstitute({
    id: catalogBigIntToId(product.id), workshop_id: catalogBigIntToId(product.workshop_id),
    batch_id: catalogBigIntToId(product.batch_id), category_id: catalogBigIntToId(product.category_id),
    name: product.name,
    price: typeof product.price === 'number' ? product.price : product.price.toNumber(),
    description: product.description, status: product.status, published_at: product.published_at,
    created_at: product.created_at, updated_at: product.updated_at,
    image_ids: imageIds.map(catalogBigIntToId),
  });
}

export function catalogProductRecordFromRows(
  row: Parameters<typeof productFromRows>[0] & {
    category: { id: bigint; name: string };
    workshop: { id: bigint; name: string };
    batch: { id: bigint; name: string; status: string; qr_token: string };
  },
  imageIds: readonly bigint[],
): CatalogProductRecord {
  if (row.batch.status !== 'draft' && row.batch.status !== 'published') {
    throw new Error(`Unexpected Catalog batch status: ${row.batch.status}`);
  }
  return Object.freeze({
    product: productFromRows(row, imageIds),
    category: Object.freeze({ id: catalogBigIntToId(row.category.id), name: row.category.name }),
    workshop: Object.freeze({ id: catalogBigIntToId(row.workshop.id), name: row.workshop.name }),
    batch: Object.freeze({
      id: catalogBigIntToId(row.batch.id), name: row.batch.name,
      status: row.batch.status, qr_token: row.batch.qr_token,
    }),
  });
}
