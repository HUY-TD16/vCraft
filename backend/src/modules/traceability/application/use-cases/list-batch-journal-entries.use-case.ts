import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id, AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { JournalEntryDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import { assertTraceabilityReader } from '../helpers/traceability-actor.helper';
import { normalizeTraceabilityPagination } from '../helpers/traceability-pagination.helper';
import { toJournalEntryDto } from '../mappers/traceability-view.mapper';

export class ListBatchJournalEntriesUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ITraceabilityQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly batchId: Id;
    readonly page?: number;
    readonly limit?: number;
  }): Promise<PageResult<JournalEntryDto>> {
    const pagination = normalizeTraceabilityPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const batch = await this.queries.findBatchById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertTraceabilityReader(input.actor, batch.workshop_id);
      const result = await this.queries.findJournalEntries({ batchId: batch.id, ...pagination }, tx);
      const media = this.media.get();
      const data = [];
      for (const entry of result.data) {
        data.push(await toJournalEntryDto(entry, input.actor, tx, media));
      }
      return Object.freeze({ data: Object.freeze(data), pagination: result.pagination });
    });
  }
}
