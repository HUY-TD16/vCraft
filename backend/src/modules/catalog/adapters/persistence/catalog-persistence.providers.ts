import type { Provider } from '@nestjs/common';
import { CATALOG_QUERY_PORT } from '../../application/ports/queries/catalog-query.port';
import { CATEGORY_REPOSITORY, PRODUCT_REPOSITORY } from '../../application/ports/repositories/catalog-repositories.port';
import { CATALOG_IMAGE_TARGET_CONTRACT } from '../../public/contracts/catalog-image-target.contract';
import { PrismaCatalogQuery } from './queries/prisma-catalog.query';
import { PrismaCategoryRepository } from './repositories/prisma-category.repository';
import { PrismaProductRepository } from './repositories/prisma-product.repository';

export const CATALOG_PERSISTENCE_PROVIDERS: Provider[] = [
  PrismaCatalogQuery,
  { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
  { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
  { provide: CATALOG_QUERY_PORT, useExisting: PrismaCatalogQuery },
  { provide: CATALOG_IMAGE_TARGET_CONTRACT, useExisting: PrismaCatalogQuery },
];
