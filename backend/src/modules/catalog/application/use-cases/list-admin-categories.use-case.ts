import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import type { CategoryDto, CategoryQuery } from '../dtos/catalog-use-case.dtos';
import { assertCatalogAdmin } from '../helpers/catalog-actor.helper';
import { toCategoryDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class ListAdminCategoriesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ICatalogQueryPort) {}

  async execute(input: { readonly actor: AuthenticatedActor } & CategoryQuery): Promise<readonly CategoryDto[]> {
    assertCatalogAdmin(input.actor);
    return this.txRunner.run(async (tx) => {
      const categories = await this.queries.findCategories({ isActive: input.isActive, search: input.search }, tx);
      return Object.freeze(categories.map(toCategoryDto));
    });
  }
}
