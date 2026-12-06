import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import { JournalEntry } from '../../domain/entities/journal-entry.entity';
import type { CreateJournalEntryCommand } from '../dtos/traceability-use-case.dtos';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { IBatchRepository, IJournalEntryRepository } from '../ports/repositories/traceability-repositories.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class CreateJournalEntryUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly batches: IBatchRepository,
    private readonly entries: IJournalEntryRepository,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: CreateJournalEntryCommand): Promise<JournalEntry> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const batch = await this.batches.lockById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);

      const candidate = JournalEntry.reconstitute({
        id: '1', // Placeholder replaced by the database-generated ID.
        batch_id: batch.id,
        performed_by: input.actor.accountId,
        ...input.write,
        created_at: now,
        updated_at: now,
      });
      const entry = await this.entries.create(candidate, tx);
      await this.media.get().replaceImages({
        contextType: 'journal_entry',
        contextId: entry.id,
        workshopId,
        imageIds: entry.image_ids,
        actor: input.actor,
      }, tx);
      return entry;
    });
  }
}
