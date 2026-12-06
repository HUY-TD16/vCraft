import type { Provider } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner';
import { MEDIA_CONTRACT, type IMediaContract } from '../../media/public/contracts/media.contract';
import { WORKSHOP_CONTRACT, type IWorkshopContract } from '../../workshops/public/contracts/workshop.contract';
import { MEDIA_CONTRACT_RESOLVER, WORKSHOP_CONTRACT_RESOLVER } from './ports/contract-resolvers.port';
import type { IMediaContractResolver, IWorkshopContractResolver } from './ports/contract-resolvers.port';
import { TRACEABILITY_QUERY_PORT } from './ports/queries/traceability-query.port';
import {
  BATCH_REPOSITORY,
  JOURNAL_EDIT_HISTORY_REPOSITORY,
  JOURNAL_ENTRY_REPOSITORY,
} from './ports/repositories/traceability-repositories.port';
import { CreateBatchUseCase } from './use-cases/create-batch.use-case';
import { RenameBatchUseCase } from './use-cases/rename-batch.use-case';
import { PublishBatchUseCase } from './use-cases/publish-batch.use-case';
import { CreateJournalEntryUseCase } from './use-cases/create-journal-entry.use-case';
import { EditJournalEntryUseCase } from './use-cases/edit-journal-entry.use-case';
import { DeleteJournalEntryUseCase } from './use-cases/delete-journal-entry.use-case';
import { ListArtisanBatchesUseCase } from './use-cases/list-artisan-batches.use-case';
import { GetArtisanBatchUseCase } from './use-cases/get-artisan-batch.use-case';
import { ListAdminBatchesUseCase } from './use-cases/list-admin-batches.use-case';
import { GetAdminBatchUseCase } from './use-cases/get-admin-batch.use-case';
import { ListBatchJournalEntriesUseCase } from './use-cases/list-batch-journal-entries.use-case';
import { ListJournalHistoryUseCase } from './use-cases/list-journal-history.use-case';
import { GetJournalHistoryUseCase } from './use-cases/get-journal-history.use-case';
import { GetPublicTraceUseCase } from './use-cases/get-public-trace.use-case';

class ModuleRefMediaContractResolver implements IMediaContractResolver {
  constructor(private readonly moduleRef: ModuleRef) {}

  get(): IMediaContract {
    return this.moduleRef.get<IMediaContract>(MEDIA_CONTRACT, { strict: false });
  }
}

class ModuleRefWorkshopContractResolver implements IWorkshopContractResolver {
  constructor(private readonly moduleRef: ModuleRef) {}

  get(): IWorkshopContract {
    return this.moduleRef.get<IWorkshopContract>(WORKSHOP_CONTRACT, { strict: false });
  }
}

export const TRACEABILITY_USE_CASES = {
  CREATE_BATCH: Symbol('CREATE_BATCH_USE_CASE'),
  RENAME_BATCH: Symbol('RENAME_BATCH_USE_CASE'),
  PUBLISH_BATCH: Symbol('PUBLISH_BATCH_USE_CASE'),
  CREATE_JOURNAL_ENTRY: Symbol('CREATE_JOURNAL_ENTRY_USE_CASE'),
  EDIT_JOURNAL_ENTRY: Symbol('EDIT_JOURNAL_ENTRY_USE_CASE'),
  DELETE_JOURNAL_ENTRY: Symbol('DELETE_JOURNAL_ENTRY_USE_CASE'),
  LIST_ARTISAN_BATCHES: Symbol('LIST_ARTISAN_BATCHES_USE_CASE'),
  GET_ARTISAN_BATCH: Symbol('GET_ARTISAN_BATCH_USE_CASE'),
  LIST_ADMIN_BATCHES: Symbol('LIST_ADMIN_BATCHES_USE_CASE'),
  GET_ADMIN_BATCH: Symbol('GET_ADMIN_BATCH_USE_CASE'),
  LIST_BATCH_JOURNAL_ENTRIES: Symbol('LIST_BATCH_JOURNAL_ENTRIES_USE_CASE'),
  LIST_JOURNAL_HISTORY: Symbol('LIST_JOURNAL_HISTORY_USE_CASE'),
  GET_JOURNAL_HISTORY: Symbol('GET_JOURNAL_HISTORY_USE_CASE'),
  GET_PUBLIC_TRACE: Symbol('GET_PUBLIC_TRACE_USE_CASE'),
} as const;

export const TRACEABILITY_APPLICATION_PROVIDERS: Provider[] = [
  {
    provide: MEDIA_CONTRACT_RESOLVER,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef): IMediaContractResolver => new ModuleRefMediaContractResolver(moduleRef),
  },
  {
    provide: WORKSHOP_CONTRACT_RESOLVER,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef): IWorkshopContractResolver => new ModuleRefWorkshopContractResolver(moduleRef),
  },
  {
    provide: TRACEABILITY_USE_CASES.CREATE_BATCH,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY],
    useFactory: (txRunner, batches) => new CreateBatchUseCase(txRunner, batches),
  },
  {
    provide: TRACEABILITY_USE_CASES.RENAME_BATCH,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY],
    useFactory: (txRunner, batches) => new RenameBatchUseCase(txRunner, batches),
  },
  {
    provide: TRACEABILITY_USE_CASES.PUBLISH_BATCH,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY],
    useFactory: (txRunner, batches) => new PublishBatchUseCase(txRunner, batches),
  },
  {
    provide: TRACEABILITY_USE_CASES.CREATE_JOURNAL_ENTRY,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY, JOURNAL_ENTRY_REPOSITORY, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, batches, entries, media) => new CreateJournalEntryUseCase(txRunner, batches, entries, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.EDIT_JOURNAL_ENTRY,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY, JOURNAL_ENTRY_REPOSITORY, JOURNAL_EDIT_HISTORY_REPOSITORY, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, batches, entries, histories, media) => new EditJournalEntryUseCase(txRunner, batches, entries, histories, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.DELETE_JOURNAL_ENTRY,
    inject: [TRANSACTION_RUNNER, BATCH_REPOSITORY, JOURNAL_ENTRY_REPOSITORY, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, batches, entries, media) => new DeleteJournalEntryUseCase(txRunner, batches, entries, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.LIST_ARTISAN_BATCHES,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT],
    useFactory: (txRunner, queries) => new ListArtisanBatchesUseCase(txRunner, queries),
  },
  {
    provide: TRACEABILITY_USE_CASES.GET_ARTISAN_BATCH,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT],
    useFactory: (txRunner, queries) => new GetArtisanBatchUseCase(txRunner, queries),
  },
  {
    provide: TRACEABILITY_USE_CASES.LIST_ADMIN_BATCHES,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT],
    useFactory: (txRunner, queries) => new ListAdminBatchesUseCase(txRunner, queries),
  },
  {
    provide: TRACEABILITY_USE_CASES.GET_ADMIN_BATCH,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT, WORKSHOP_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, workshops) => new GetAdminBatchUseCase(txRunner, queries, workshops),
  },
  {
    provide: TRACEABILITY_USE_CASES.LIST_BATCH_JOURNAL_ENTRIES,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new ListBatchJournalEntriesUseCase(txRunner, queries, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.LIST_JOURNAL_HISTORY,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new ListJournalHistoryUseCase(txRunner, queries, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.GET_JOURNAL_HISTORY,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, media) => new GetJournalHistoryUseCase(txRunner, queries, media),
  },
  {
    provide: TRACEABILITY_USE_CASES.GET_PUBLIC_TRACE,
    inject: [TRANSACTION_RUNNER, TRACEABILITY_QUERY_PORT, WORKSHOP_CONTRACT_RESOLVER, MEDIA_CONTRACT_RESOLVER],
    useFactory: (txRunner, queries, workshops, media) => new GetPublicTraceUseCase(txRunner, queries, workshops, media),
  },
];
