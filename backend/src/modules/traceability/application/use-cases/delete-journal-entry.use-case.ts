import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { DeleteJournalEntryCommand } from '../dtos/traceability-use-case.dtos';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { IBatchRepository, IJournalEntryRepository } from '../ports/repositories/traceability-repositories.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class DeleteJournalEntryUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly batches: IBatchRepository,
    private readonly entries: IJournalEntryRepository,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: DeleteJournalEntryCommand): Promise<void> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    await this.txRunner.run(async (tx) => {
      const batch = await this.batches.lockById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);

      const entry = await this.entries.lockById(input.entryId, tx);
      if (!entry || entry.batch_id !== batch.id) {
        throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      }
      entry.assertCanDelete(batch.status);
      await this.media.get().replaceImages({
        contextType: 'journal_entry',
        contextId: entry.id,
        workshopId,
        imageIds: [],
        actor: input.actor,
      }, tx);
      await this.entries.delete(entry.id, tx);
    });
  }
}
