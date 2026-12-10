import { Module } from '@nestjs/common';
import { SecurityModule } from '../common/security/security.module';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { CatalogService } from '../modules/catalog/application/services/catalog.service';
import { CatalogModule } from '../modules/catalog/catalog.module';
import { CommunityModule } from '../modules/community/community.module';
import { IdentityService } from '../modules/identity/application/services/identity.service';
import { IdentityModule } from '../modules/identity/identity.module';
import { MediaService } from '../modules/media/application/services/media.service';
import { MediaModule } from '../modules/media/media.module';
import { TraceabilityModule } from '../modules/traceability/traceability.module';
import {
  TradingAcceptanceService,
  TradingModule,
} from '../modules/trading/trading.module';
import { WorkshopService } from '../modules/workshops/application/services/workshop.service';
import { WorkshopsModule } from '../modules/workshops/workshops.module';
import { RegisterArtisanWorkflowModule } from '../workflows/register-artisan/register-artisan.module';
import { TradingWorkflowsModule } from '../workflows/trading-workflows.module';

const identityModule = IdentityModule.register(IdentityService);
const mediaModule = MediaModule.register(MediaService, { imports: [identityModule] });
const workshopsModule = WorkshopsModule.register(WorkshopService, { imports: [mediaModule] });
const traceabilityModule = TraceabilityModule.register(undefined, {
  imports: [mediaModule, workshopsModule],
});
const catalogModule = CatalogModule.register(CatalogService, {
  imports: [mediaModule, traceabilityModule],
});
const tradingModule = TradingModule.register(TradingAcceptanceService, {
  imports: [workshopsModule],
});
const tradingWorkflowsModule = TradingWorkflowsModule.register({
  imports: [tradingModule, catalogModule, traceabilityModule, workshopsModule],
});
const registerArtisanWorkflowModule = RegisterArtisanWorkflowModule.register({
  imports: [identityModule, workshopsModule, mediaModule],
});

@Module({
  imports: [
    DatabaseModule,
    SecurityModule.register([identityModule]),
    identityModule,
    mediaModule,
    workshopsModule,
    traceabilityModule,
    catalogModule,
    CommunityModule,
    tradingModule,
    tradingWorkflowsModule,
    registerArtisanWorkflowModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
