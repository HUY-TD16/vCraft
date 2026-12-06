import { InvalidCatalogInputError } from '../errors/catalog-domain.errors';

export const PRODUCT_STATUSES = ['draft', 'published', 'hidden'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export function assertProductStatus(value: string): asserts value is ProductStatus {
  if (!PRODUCT_STATUSES.includes(value as ProductStatus)) {
    throw new InvalidCatalogInputError('Product status must be draft, published, or hidden.', {
      field: 'status',
    });
  }
}
