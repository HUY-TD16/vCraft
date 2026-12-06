import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import type { BatchStatus } from '../../domain/value-objects/batch-status';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { AdminBatchDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertTraceabilityAdmin } from '../helpers/traceability-actor.helper';
import { normalizeTraceabilityPagination } from '../helpers/traceability-pagination.helper';
import { toAdminBatchDto } from '../mappers/traceability-view.mapper';

export class ListAdminBatchesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ITraceabilityQueryPort) {}

  async execute(input: {
    readonly actor: AuthenticatedActor;
    readonly workshopId?: Id;
    readonly status?: BatchStatus;
    readonly search?: string;
    readonly page?: number;
    readonly limit?: number;
  }): Promise<PageResult<AdminBatchDto>> {
    assertTraceabilityAdmin(input.actor);
    const pagination = normalizeTraceabilityPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const result = await this.queries.findAdminBatches({
        workshopId: input.workshopId,
        status: input.status,
        search: input.search,
        ...pagination,
      }, tx);
      return Object.freeze({
        data: Object.freeze(result.data.map(({ batch, workshop }) => toAdminBatchDto(batch, workshop))),
        pagination: result.pagination,
      });
    });
  }
}
