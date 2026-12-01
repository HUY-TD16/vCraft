import { Module } from '@nestjs/common';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { SecurityModule } from '../common/security/security.module';
import { TradingModule } from '../modules/trading/trading.module';
import { TradingWorkflowsModule } from '../workflows/trading-workflows.module';

@Module({
  imports: [
    DatabaseModule,
    SecurityModule.register(),
    TradingModule,
    TradingWorkflowsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
