import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id, AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { JournalHistoryDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertJournalHistoryAccess } from '../helpers/assert-journal-history-access';
import { normalizeTraceabilityPagination } from '../helpers/traceability-pagination.helper';
import { toJournalHistoryDto } from '../mappers/traceability-view.mapper';

export class ListJournalHistoryUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ITraceabilityQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly batchId: Id;
    readonly entryId: Id;
    readonly page?: number;
    readonly limit?: number;
  }): Promise<PageResult<JournalHistoryDto>> {
    const pagination = normalizeTraceabilityPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      await assertJournalHistoryAccess({ ...input, queries: this.queries, tx });
      const result = await this.queries.findJournalHistory({ entryId: input.entryId, ...pagination }, tx);
      const media = this.media.get();
      const data = [];
      for (const record of result.data) {
        data.push(await toJournalHistoryDto(record, input.actor, tx, media));
      }
      return Object.freeze({ data: Object.freeze(data), pagination: result.pagination });
    });
  }
}
