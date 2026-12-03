import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { PublicProductListItemDto, PublicProductQuery } from '../dtos/catalog-use-case.dtos';
import { normalizeCatalogPagination } from '../helpers/catalog-pagination.helper';
import { toPublicProductListItemDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class ListPublicProductsUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ICatalogQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: PublicProductQuery): Promise<PageResult<PublicProductListItemDto>> {
    const pagination = normalizeCatalogPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const result = await this.queries.listPublicProducts({ ...input, ...pagination }, tx);
      const media = this.media.get();
      const data = [];
      for (const record of result.data) data.push(await toPublicProductListItemDto(record, tx, media));
      return Object.freeze({ data: Object.freeze(data), pagination: result.pagination });
    });
  }
}
