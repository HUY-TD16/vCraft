import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { OwnProductDto, OwnProductQuery } from '../dtos/catalog-use-case.dtos';
import { assertCatalogArtisan } from '../helpers/catalog-actor.helper';
import { normalizeCatalogPagination } from '../helpers/catalog-pagination.helper';
import { toOwnProductDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class ListArtisanProductsUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ICatalogQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor } & OwnProductQuery): Promise<PageResult<OwnProductDto>> {
    const workshopId = assertCatalogArtisan(input.actor);
    const pagination = normalizeCatalogPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const result = await this.queries.listOwnProducts({
        workshopId,
        status: input.status,
        categoryId: input.categoryId,
        batchId: input.batchId,
        search: input.search,
        ...pagination,
      }, tx);
      const media = this.media.get();
      const data = [];
      for (const record of result.data) data.push(await toOwnProductDto(record, input.actor, tx, media));
      return Object.freeze({ data: Object.freeze(data), pagination: result.pagination });
    });
  }
}
