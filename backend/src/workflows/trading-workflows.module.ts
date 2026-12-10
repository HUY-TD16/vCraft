import {
  Module,
  type DynamicModule,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from '../common/application/ports/transaction-runner';
import { DatabaseModule } from '../infrastructure/database/database.module';
import {
  CATALOG_CONTRACT,
  type ICatalogContract,
} from '../modules/catalog/public/contracts/catalog.contract';
import {
  TRACEABILITY_CONTRACT,
  type ITraceabilityContract,
} from '../modules/traceability/public/contracts/traceability.contract';
import {
  TRADING_CONTRACT,
  type ITradingContract,
} from '../modules/trading/public';
import { TradingModule } from '../modules/trading/trading.module';
import {
  WORKSHOP_CONTRACT,
  type IWorkshopContract,
} from '../modules/workshops/public/contracts/workshop.contract';
import { AcceptQuotationWorkflow } from './accept-quotation/accept-quotation.workflow';
import { LinkBatchesWorkflow } from './link-batches/link-batches.workflow';
import { SendRequestWorkflow } from './send-request/send-request.workflow';
import {
  ArtisanTradingWorkflowController,
  BuyerTradingWorkflowController,
} from './trading-workflows.controllers';

const workflowControllers = [
  BuyerTradingWorkflowController,
  ArtisanTradingWorkflowController,
];

const workflowProviders: Provider[] = [
  {
    provide: SendRequestWorkflow,
    useFactory: (
      txRunner: TransactionRunner,
      tradingContract: ITradingContract,
      catalogContract?: ICatalogContract,
      workshopContract?: IWorkshopContract,
    ) => new SendRequestWorkflow(txRunner, tradingContract, catalogContract, workshopContract),
    inject: [
      TRANSACTION_RUNNER,
      TRADING_CONTRACT,
      { token: CATALOG_CONTRACT, optional: true },
      { token: WORKSHOP_CONTRACT, optional: true },
    ],
  },
  {
    provide: AcceptQuotationWorkflow,
    useFactory: (
      txRunner: TransactionRunner,
      tradingContract: ITradingContract,
      workshopContract?: IWorkshopContract,
    ) => new AcceptQuotationWorkflow(txRunner, tradingContract, workshopContract),
    inject: [
      TRANSACTION_RUNNER,
      TRADING_CONTRACT,
      { token: WORKSHOP_CONTRACT, optional: true },
    ],
  },
  {
    provide: LinkBatchesWorkflow,
    useFactory: (
      txRunner: TransactionRunner,
      tradingContract: ITradingContract,
      traceabilityContract?: ITraceabilityContract,
    ) => new LinkBatchesWorkflow(txRunner, tradingContract, traceabilityContract),
    inject: [
      TRANSACTION_RUNNER,
      TRADING_CONTRACT,
      { token: TRACEABILITY_CONTRACT, optional: true },
    ],
  },
];

@Module({})
export class TradingWorkflowsModule {
  static register(
    dependencies: Pick<ModuleMetadata, 'imports'> = {},
  ): DynamicModule {
    const imports = dependencies.imports ?? [];
    const hasTradingModule = imports.some(
      (item) =>
        item === TradingModule ||
        (typeof item === 'object' &&
          item !== null &&
          'module' in item &&
          item.module === TradingModule),
    );
    return {
      module: TradingWorkflowsModule,
      imports: [
        DatabaseModule,
        ...(hasTradingModule ? [] : [TradingModule]),
        ...imports,
      ],
      controllers: workflowControllers,
      providers: workflowProviders,
      exports: [SendRequestWorkflow, AcceptQuotationWorkflow, LinkBatchesWorkflow],
    };
  }
}
