import { Module, type DynamicModule, type ModuleMetadata, type Type } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { TRACEABILITY_CONTRACT, type ITraceabilityContract } from './public/contracts/traceability.contract';
import { TRACEABILITY_IMAGE_TARGET_CONTRACT } from './public/contracts/traceability-image-target.contract';
import { TRACEABILITY_APPLICATION_PROVIDERS } from './application/traceability-application.providers';
import { TRACEABILITY_PERSISTENCE_PROVIDERS } from './adapters/persistence/traceability-persistence.providers';
import { PrismaTraceabilityContractAdapter } from './adapters/persistence/queries/traceability-contract.adapter';
import { AdminTraceabilityController, ArtisanTraceabilityController, PublicTraceabilityController, TraceabilityHistoryController } from './adapters/http/controllers/traceability.controller';
import { TraceabilityHttpMapper } from './adapters/http/mappers/traceability-http.mapper';

@Module({})
export class TraceabilityModule {
  static register(
    implementation: Type<ITraceabilityContract> = PrismaTraceabilityContractAdapter,
    dependencies: Pick<ModuleMetadata, 'imports' | 'providers' | 'controllers'> = {},
  ): DynamicModule {
    return {
      module: TraceabilityModule,
      imports: [DatabaseModule, ...(dependencies.imports ?? [])],
      controllers: [ArtisanTraceabilityController, AdminTraceabilityController, TraceabilityHistoryController, PublicTraceabilityController, ...(dependencies.controllers ?? [])],
      providers: [
        ...TRACEABILITY_PERSISTENCE_PROVIDERS,
        ...TRACEABILITY_APPLICATION_PROVIDERS,
        TraceabilityHttpMapper,
        ...(dependencies.providers ?? []),
        implementation,
        { provide: TRACEABILITY_CONTRACT, useExisting: implementation },
      ],
      exports: [TRACEABILITY_CONTRACT, TRACEABILITY_IMAGE_TARGET_CONTRACT],
    };
  }
}
