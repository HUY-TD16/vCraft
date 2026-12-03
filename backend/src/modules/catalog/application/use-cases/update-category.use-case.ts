import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { CategoryDto } from '../dtos/catalog-use-case.dtos';
import { assertCatalogAdmin } from '../helpers/catalog-actor.helper';
import { toCategoryDto } from '../mappers/catalog-view.mapper';
import type { ICategoryRepository } from '../ports/repositories/catalog-repositories.port';

export class UpdateCategoryUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly categories: ICategoryRepository) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly categoryId: Id; readonly name: string; readonly isActive: boolean; readonly now?: Date }): Promise<CategoryDto> {
    assertCatalogAdmin(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const current = await this.categories.lockById(input.categoryId, tx);
      if (!current) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      const updated = current.rename(input.name, now).setActive(input.isActive, now);
      return toCategoryDto(await this.categories.update(updated, tx));
    });
  }
}
