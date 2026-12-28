import type { Provider } from '@nestjs/common';
import { TRACEABILITY_QUERY_PORT } from '../../application/ports/queries/traceability-query.port';
import { BATCH_REPOSITORY, JOURNAL_EDIT_HISTORY_REPOSITORY, JOURNAL_ENTRY_REPOSITORY } from '../../application/ports/repositories/traceability-repositories.port';
import { TRACEABILITY_CONTRACT } from '../../public/contracts/traceability.contract';
import { TRACEABILITY_IMAGE_TARGET_CONTRACT } from '../../public/contracts/traceability-image-target.contract';
import { PrismaTraceabilityContractAdapter } from './queries/traceability-contract.adapter';
import { PrismaTraceabilityQueryAdapter } from './queries/traceability-query.adapter';
import { PrismaBatchRepository } from './repositories/prisma-batch.repository';
import { PrismaJournalEditHistoryRepository } from './repositories/prisma-journal-edit-history.repository';
import { PrismaJournalEntryRepository } from './repositories/prisma-journal-entry.repository';

export const TRACEABILITY_PERSISTENCE_PROVIDERS: Provider[] = [
  PrismaBatchRepository,
  PrismaJournalEntryRepository,
  PrismaJournalEditHistoryRepository,
  PrismaTraceabilityQueryAdapter,
  PrismaTraceabilityContractAdapter,
  { provide: BATCH_REPOSITORY, useExisting: PrismaBatchRepository },
  { provide: JOURNAL_ENTRY_REPOSITORY, useExisting: PrismaJournalEntryRepository },
  { provide: JOURNAL_EDIT_HISTORY_REPOSITORY, useExisting: PrismaJournalEditHistoryRepository },
  { provide: TRACEABILITY_QUERY_PORT, useExisting: PrismaTraceabilityQueryAdapter },
  { provide: TRACEABILITY_CONTRACT, useExisting: PrismaTraceabilityContractAdapter },
  { provide: TRACEABILITY_IMAGE_TARGET_CONTRACT, useExisting: PrismaTraceabilityContractAdapter },
];
