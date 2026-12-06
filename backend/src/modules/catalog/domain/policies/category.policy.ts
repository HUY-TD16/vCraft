import { CatalogResourceInUseError } from '../errors/catalog-domain.errors';

export function assertCategoryCanBeDeleted(isReferenced: boolean): void {
  if (isReferenced) throw new CatalogResourceInUseError('Category');
}
