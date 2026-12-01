import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { Batch } from '../../domain/entities/batch.entity';
import type { PublishBatchCommand } from '../dtos/traceability-use-case.dtos';
import type { IBatchRepository } from '../ports/repositories/traceability-repositories.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class PublishBatchUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly batches: IBatchRepository) {}

  async execute(input: PublishBatchCommand): Promise<Batch> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const batch = await this.batches.lockById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);
      if (batch.status === 'published') return batch;
      const validJournalEntryCount = await this.batches.countJournalEntries(batch.id, tx);
      return this.batches.update(batch.publish({ validJournalEntryCount, now }), tx);
    });
  }
}
