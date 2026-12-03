import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import { Category } from '../../domain/entities/category.entity';
import type { CategoryDto } from '../dtos/catalog-use-case.dtos';
import { assertCatalogAdmin } from '../helpers/catalog-actor.helper';
import { toCategoryDto } from '../mappers/catalog-view.mapper';
import type { ICategoryRepository } from '../ports/repositories/catalog-repositories.port';

export class CreateCategoryUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly categories: ICategoryRepository) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly name: string; readonly now?: Date }): Promise<CategoryDto> {
    assertCatalogAdmin(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const category = Category.reconstitute({ id: '1', name: input.name, is_active: true, created_at: now, updated_at: now });
      return toCategoryDto(await this.categories.create(category, tx));
    });
  }
}
