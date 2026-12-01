import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { BatchStatus } from '../../domain/value-objects/batch-status';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { BatchDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';
import { toBatchDto } from '../mappers/traceability-view.mapper';

export class ListArtisanBatchesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ITraceabilityQueryPort) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly status?: BatchStatus;
    readonly search?: string;
  }): Promise<readonly BatchDto[]> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    return this.txRunner.run(async (tx) => {
      const batches = await this.queries.findArtisanBatches({
        workshopId,
        status: input.status,
        search: input.search,
      }, tx);
      return Object.freeze(batches.map(toBatchDto));
    });
  }
}
