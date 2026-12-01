import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { AdminBatchDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import type { IWorkshopContractResolver } from '../ports/contract-resolvers.port';
import { assertTraceabilityAdmin } from '../helpers/traceability-actor.helper';
import { toAdminBatchDto } from '../mappers/traceability-view.mapper';

export class GetAdminBatchUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ITraceabilityQueryPort,
    private readonly workshops: IWorkshopContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly batchId: Id }): Promise<AdminBatchDto> {
    assertTraceabilityAdmin(input.actor);
    return this.txRunner.run(async (tx) => {
      const batch = await this.queries.findBatchById(input.batchId, tx);
      if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      const workshop = await this.workshops.get().getWorkshopSummary(batch.workshop_id);
      if (!workshop) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toAdminBatchDto(batch, { id: workshop.id, name: workshop.name });
    });
  }
}
