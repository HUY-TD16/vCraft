import { Module, type DynamicModule, type ModuleMetadata } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { RegisterArtisanController } from './register-artisan.controller';
import { RegisterArtisanWorkflow } from './register-artisan.workflow';

@Module({})
export class RegisterArtisanWorkflowModule {
  static register(
    dependencies: Pick<ModuleMetadata, 'imports'> = {},
  ): DynamicModule {
    return {
      module: RegisterArtisanWorkflowModule,
      imports: [DatabaseModule, ...(dependencies.imports ?? [])],
      controllers: [RegisterArtisanController],
      providers: [RegisterArtisanWorkflow],
      exports: [RegisterArtisanWorkflow],
    };
  }
}
