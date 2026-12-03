import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { EditJournalEntryCommand } from '../dtos/traceability-use-case.dtos';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { IBatchRepository, IJournalEditHistoryRepository, IJournalEntryRepository } from '../ports/repositories/traceability-repositories.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class EditJournalEntryUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly batches: IBatchRepository,
    private readonly entries: IJournalEntryRepository,
    private readonly histories: IJournalEditHistoryRepository,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: EditJournalEntryCommand) {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const batch = await this.batches.lockById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);

      const current = await this.entries.lockById(input.entryId, tx);
      if (!current || current.batch_id !== batch.id) {
        throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      }
      const edit = current.edit({
        write: input.write,
        batchStatus: batch.status,
        editedBy: input.actor.accountId,
        now,
      });
      const media = this.media.get();

      if (edit.history !== null) {
        const history = await this.histories.create(edit.history, tx);
        await media.retainHistoryImages({
          historyId: history.id,
          entryId: current.id,
          imageIds: current.image_ids,
        }, tx);
      }

      await media.replaceImages({
        contextType: 'journal_entry',
        contextId: current.id,
        workshopId,
        imageIds: edit.entry.image_ids,
        actor: input.actor,
      }, tx);
      return this.entries.update(edit.entry, tx);
    });
  }
}
