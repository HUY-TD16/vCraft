import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../common/application/types/pagination';
import type { CategoryDto, CategoryQuery } from '../dtos/catalog-use-case.dtos';
import { assertCatalogAdmin } from '../helpers/catalog-actor.helper';
import { normalizeCatalogPagination } from '../helpers/catalog-pagination.helper';
import { toCategoryDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class ListAdminCategoriesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ICatalogQueryPort) {}

  async execute(input: { readonly actor: AuthenticatedActor } & CategoryQuery): Promise<PageResult<CategoryDto>> {
    assertCatalogAdmin(input.actor);
    const pagination = normalizeCatalogPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const result = await this.queries.findCategories(
        { isActive: input.isActive, search: input.search, ...pagination },
        tx,
      );
      return Object.freeze({
        data: Object.freeze(result.data.map(toCategoryDto)),
        pagination: result.pagination,
      });
    });
  }
}
