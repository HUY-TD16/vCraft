import { Module, type DynamicModule, type ModuleMetadata, type Type } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CATALOG_CONTRACT, CATALOG_IMAGE_TARGET_CONTRACT, type ICatalogContract } from './public';
import { CATALOG_PERSISTENCE_PROVIDERS } from './adapters/persistence/catalog-persistence.providers';
import {
  AdminCatalogCategoriesController, ArtisanCatalogProductsController, PublicCatalogController,
} from './adapters/http/controllers/catalog.controller';
import { CATALOG_APPLICATION_PROVIDERS } from './application/catalog-application.providers';

@Module({})
export class CatalogModule {
  static register(
    implementation: Type<ICatalogContract>,
    dependencies: Pick<ModuleMetadata, 'imports' | 'providers' | 'controllers'> = {},
  ): DynamicModule {
    return {
      module: CatalogModule,
      imports: [DatabaseModule, ...(dependencies.imports ?? [])],
      controllers: [
        PublicCatalogController,
        AdminCatalogCategoriesController,
        ArtisanCatalogProductsController,
        ...(dependencies.controllers ?? []),
      ],
      providers: [
        ...CATALOG_PERSISTENCE_PROVIDERS,
        ...CATALOG_APPLICATION_PROVIDERS,
        ...(dependencies.providers ?? []),
        implementation,
        { provide: CATALOG_CONTRACT, useExisting: implementation },
      ],
      exports: [CATALOG_CONTRACT, CATALOG_IMAGE_TARGET_CONTRACT],
    };
  }
}
