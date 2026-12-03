import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id, AuthenticatedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { BatchDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertOwnedBatchWorkshop, assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';
import { toBatchDto } from '../mappers/traceability-view.mapper';

export class GetArtisanBatchUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ITraceabilityQueryPort) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly batchId: Id }): Promise<BatchDto> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    return this.txRunner.run(async (tx) => {
      const batch = await this.queries.findBatchById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedBatchWorkshop(batch.workshop_id, workshopId);
      return toBatchDto(batch);
    });
  }
}
