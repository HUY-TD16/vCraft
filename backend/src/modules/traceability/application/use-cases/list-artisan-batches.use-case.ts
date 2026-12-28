import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { BatchStatus } from '../../domain/value-objects/batch-status';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { BatchDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';
import { normalizeTraceabilityPagination } from '../helpers/traceability-pagination.helper';
import { toBatchDto } from '../mappers/traceability-view.mapper';

export class ListArtisanBatchesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ITraceabilityQueryPort) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly status?: BatchStatus;
    readonly search?: string;
    readonly page?: number;
    readonly limit?: number;
  }): Promise<PageResult<BatchDto>> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const pagination = normalizeTraceabilityPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const result = await this.queries.findArtisanBatches({
        workshopId,
        status: input.status,
        search: input.search,
        ...pagination,
      }, tx);
      return Object.freeze({
        data: Object.freeze(result.data.map(toBatchDto)),
        pagination: result.pagination,
      });
    });
  }
}
