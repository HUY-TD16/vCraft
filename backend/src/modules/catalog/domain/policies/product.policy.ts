import {
  CatalogResourceInUseError,
  InvalidCatalogStateError,
} from '../errors/catalog-domain.errors';
import type { ProductStatus } from '../value-objects/product-status';

export function assertProductCanBeDeleted(input: {
  readonly status: ProductStatus;
  readonly isReferenced: boolean;
}): void {
  if (input.status !== 'draft') {
    throw new InvalidCatalogStateError('Only draft products can be deleted.', {
      entity: 'Product',
      field: 'status',
    });
  }
  if (input.isReferenced) throw new CatalogResourceInUseError('Product');
}
