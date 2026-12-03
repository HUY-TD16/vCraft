import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { Batch } from '../../domain/entities/batch.entity';
import type { RenameBatchCommand } from '../dtos/traceability-use-case.dtos';
import type { IBatchRepository } from '../ports/repositories/traceability-repositories.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class RenameBatchUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly batches: IBatchRepository) {}

  async execute(input: RenameBatchCommand): Promise<Batch> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const batch = await this.batches.lockById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);
      return this.batches.update(batch.rename(input.name, now), tx);
    });
  }
}
