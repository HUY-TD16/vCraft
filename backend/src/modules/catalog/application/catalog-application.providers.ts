import type { Provider } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner';
import { MEDIA_CONTRACT, type IMediaContract } from '../../media/public/contracts/media.contract';
import { TRACEABILITY_CONTRACT, type ITraceabilityContract } from '../../traceability/public/contracts/traceability.contract';
import { CATALOG_QUERY_PORT } from './ports/queries/catalog-query.port';
import { CATEGORY_REPOSITORY, PRODUCT_REPOSITORY } from './ports/repositories/catalog-repositories.port';
import type { IMediaContractResolver, ITraceabilityContractResolver } from './ports/contract-resolvers.port';
import { MEDIA_CONTRACT_RESOLVER, TRACEABILITY_CONTRACT_RESOLVER } from './ports/contract-resolvers.port';
import { ListAdminCategoriesUseCase } from './use-cases/list-admin-categories.use-case';
import { ListPublicCategoriesUseCase } from './use-cases/list-public-categories.use-case';
import { CreateCategoryUseCase } from './use-cases/create-category.use-case';
import { UpdateCategoryUseCase } from './use-cases/update-category.use-case';
import { DeleteCategoryUseCase } from './use-cases/delete-category.use-case';
import { ListPublicProductsUseCase } from './use-cases/list-public-products.use-case';
import { GetPublicProductUseCase } from './use-cases/get-public-product.use-case';
import { ListArtisanProductsUseCase } from './use-cases/list-artisan-products.use-case';
import { GetArtisanProductUseCase } from './use-cases/get-artisan-product.use-case';
import { CreateProductUseCase } from './use-cases/create-product.use-case';
import { UpdateProductUseCase } from './use-cases/update-product.use-case';
import { ChangeProductStatusUseCase } from './use-cases/change-product-status.use-case';
import { DeleteProductUseCase } from './use-cases/delete-product.use-case';

class ModuleRefMediaContractResolver implements IMediaContractResolver {
  constructor(private readonly moduleRef: ModuleRef) {}
  get(): IMediaContract {
    return this.moduleRef.get<IMediaContract>(MEDIA_CONTRACT, { strict: false });
  }
}

class ModuleRefTraceabilityContractResolver implements ITraceabilityContractResolver {
  constructor(private readonly moduleRef: ModuleRef) {}
  get(): ITraceabilityContract {
    return this.moduleRef.get<ITraceabilityContract>(TRACEABILITY_CONTRACT, { strict: false });
  }
}

export const CATALOG_USE_CASES = {
  LIST_ADMIN_CATEGORIES: Symbol('LIST_ADMIN_CATEGORIES_USE_CASE'),
  LIST_PUBLIC_CATEGORIES: Symbol('LIST_PUBLIC_CATEGORIES_USE_CASE'),
  CREATE_CATEGORY: Symbol('CREATE_CATEGORY_USE_CASE'),
  UPDATE_CATEGORY: Symbol('UPDATE_CATEGORY_USE_CASE'),
  DELETE_CATEGORY: Symbol('DELETE_CATEGORY_USE_CASE'),
  LIST_PUBLIC_PRODUCTS: Symbol('LIST_PUBLIC_PRODUCTS_USE_CASE'),
  GET_PUBLIC_PRODUCT: Symbol('GET_PUBLIC_PRODUCT_USE_CASE'),
  LIST_ARTISAN_PRODUCTS: Symbol('LIST_ARTISAN_PRODUCTS_USE_CASE'),
  GET_ARTISAN_PRODUCT: Symbol('GET_ARTISAN_PRODUCT_USE_CASE'),
  CREATE_PRODUCT: Symbol('CREATE_PRODUCT_USE_CASE'),
  UPDATE_PRODUCT: Symbol('UPDATE_PRODUCT_USE_CASE'),
  CHANGE_PRODUCT_STATUS: Symbol('CHANGE_PRODUCT_STATUS_USE_CASE'),
  DELETE_PRODUCT: Symbol('DELETE_PRODUCT_USE_CASE'),
} as const;

export const CATALOG_APPLICATION_PROVIDERS: Provider[] = [
  {
    provide: MEDIA_CONTRACT_RESOLVER,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef): IMediaContractResolver => new ModuleRefMediaContractResolver(moduleRef),
  },
  {
    provide: TRACEABILITY_CONTRACT_RESOLVER,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef): ITraceabilityContractResolver => new ModuleRefTraceabilityContractResolver(moduleRef),
  },
  {
    provide: CATALOG_USE_CASES.LIST_ADMIN_CATEGORIES,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT],
    useFactory: (txRunner, queries) => new ListAdminCategoriesUseCase(txRunner, queries),
  },
  {
    provide: CATALOG_USE_CASES.LIST_PUBLIC_CATEGORIES,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT],
    useFactory: (txRunner, queries) => new ListPublicCategoriesUseCase(txRunner, queries),
  },
  {
    provide: CATALOG_USE_CASES.CREATE_CATEGORY,
    inject: [TRANSACTION_RUNNER, CATEGORY_REPOSITORY],
    useFactory: (txRunner, categories) => new CreateCategoryUseCase(txRunner, categories),
  },
  {
    provide: CATALOG_USE_CASES.UPDATE_CATEGORY,
    inject: [TRANSACTION_RUNNER, CATEGORY_REPOSITORY],
    useFactory: (txRunner, categories) => new UpdateCategoryUseCase(txRunner, categories),
  },
  {
    provide: CATALOG_USE_CASES.DELETE_CATEGORY,
    inject: [TRANSACTION_RUNNER, CATEGORY_REPOSITORY],
    useFactory: (txRunner, categories) => new DeleteCategoryUseCase(txRunner, categories),
  },
  {
    provide: CATALOG_USE_CASES.LIST_PUBLIC_PRODUCTS,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new ListPublicProductsUseCase(txRunner, queries, media),
  },
  {
    provide: CATALOG_USE_CASES.GET_PUBLIC_PRODUCT,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new GetPublicProductUseCase(txRunner, queries, media),
  },
  {
    provide: CATALOG_USE_CASES.LIST_ARTISAN_PRODUCTS,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new ListArtisanProductsUseCase(txRunner, queries, media),
  },
  {
    provide: CATALOG_USE_CASES.GET_ARTISAN_PRODUCT,
    inject: [TRANSACTION_RUNNER, CATALOG_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new GetArtisanProductUseCase(txRunner, queries, media),
  },
  {
    provide: CATALOG_USE_CASES.CREATE_PRODUCT,
    inject: [TRANSACTION_RUNNER, CATEGORY_REPOSITORY, PRODUCT_REPOSITORY, CATALOG_QUERY_PORT, TRACEABILITY_CONTRACT_RESOLVER, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, categories, products, queries, traceability, media) => new CreateProductUseCase(txRunner, categories, products, queries, traceability, media),
  },
  {
    provide: CATALOG_USE_CASES.UPDATE_PRODUCT,
    inject: [TRANSACTION_RUNNER, CATEGORY_REPOSITORY, PRODUCT_REPOSITORY, CATALOG_QUERY_PORT, TRACEABILITY_CONTRACT_RESOLVER, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, categories, products, queries, traceability, media) => new UpdateProductUseCase(txRunner, categories, products, queries, traceability, media),
  },
  {
    provide: CATALOG_USE_CASES.CHANGE_PRODUCT_STATUS,
    inject: [TRANSACTION_RUNNER, PRODUCT_REPOSITORY, CATALOG_QUERY_PORT, TRACEABILITY_CONTRACT_RESOLVER, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, products, queries, traceability, media) => new ChangeProductStatusUseCase(txRunner, products, queries, traceability, media),
  },
  {
    provide: CATALOG_USE_CASES.DELETE_PRODUCT,
    inject: [TRANSACTION_RUNNER, PRODUCT_REPOSITORY, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, products, media) => new DeleteProductUseCase(txRunner, products, media),
  },
];
