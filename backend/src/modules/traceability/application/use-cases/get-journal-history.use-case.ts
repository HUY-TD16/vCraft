import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id, AuthenticatedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { JournalHistoryDto } from '../dtos/traceability-query.dtos';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertJournalHistoryAccess } from '../helpers/assert-journal-history-access';
import { toJournalHistoryDto } from '../mappers/traceability-view.mapper';

export class GetJournalHistoryUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ITraceabilityQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly batchId: Id;
    readonly entryId: Id;
    readonly historyId: Id;
  }): Promise<JournalHistoryDto> {
    return this.txRunner.run(async (tx) => {
      await assertJournalHistoryAccess({ ...input, queries: this.queries, tx });
      const record = await this.queries.findJournalHistoryById(input.entryId, input.historyId, tx);
      if (!record) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toJournalHistoryDto(record, input.actor, tx, this.media.get());
    });
  }
}
