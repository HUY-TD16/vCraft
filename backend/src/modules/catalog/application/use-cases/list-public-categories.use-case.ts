import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { CategoryDto } from '../dtos/catalog-use-case.dtos';
import { toCategoryDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class ListPublicCategoriesUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly queries: ICatalogQueryPort) {}

  async execute(): Promise<readonly CategoryDto[]> {
    return this.txRunner.run(async (tx) => {
      const categories = await this.queries.findCategories({ isActive: true }, tx);
      return Object.freeze(categories.map(toCategoryDto));
    });
  }
}
