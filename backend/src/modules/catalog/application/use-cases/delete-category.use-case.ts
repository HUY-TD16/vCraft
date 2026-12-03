import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import { assertCategoryCanBeDeleted } from '../../domain/policies/category.policy';
import { assertCatalogAdmin } from '../helpers/catalog-actor.helper';
import type { ICategoryRepository } from '../ports/repositories/catalog-repositories.port';

export class DeleteCategoryUseCase {
  constructor(private readonly txRunner: TransactionRunner, private readonly categories: ICategoryRepository) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly categoryId: Id }): Promise<void> {
    assertCatalogAdmin(input.actor);
    await this.txRunner.run(async (tx) => {
      const category = await this.categories.lockById(input.categoryId, tx);
      if (!category) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertCategoryCanBeDeleted(await this.categories.isReferenced(category.id, tx));
      await this.categories.delete(category.id, tx);
    });
  }
}
