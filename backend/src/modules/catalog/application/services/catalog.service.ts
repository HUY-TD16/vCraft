import { Inject, Injectable } from '@nestjs/common';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { Id, TrustedActor } from '../../../../common/application/types/contract-types';
import type { ICatalogContract } from '../../public';
import { CATALOG_QUERY_PORT, type ICatalogQueryPort } from '../ports/queries/catalog-query.port';

const byNumericId = (left: Id, right: Id): number => {
  const a = BigInt(left);
  const b = BigInt(right);
  return a < b ? -1 : a > b ? 1 : 0;
};

/** Implements Catalog's shared contract for Trading and Media using the caller's transaction. */
@Injectable()
export class CatalogService implements ICatalogContract {
  constructor(@Inject(CATALOG_QUERY_PORT) private readonly queries: ICatalogQueryPort) {}

  async findEligibleWorkshopIds(input: { readonly categoryId: Id }, tx: TransactionContext): Promise<Id[]> {
    const category = await this.queries.findCategoryStatus(input.categoryId, tx);
    if (!category) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    if (!category.isActive) throw new BusinessRuleException('INVALID_STATE');
    const ids = await this.queries.findEligibleWorkshopIds(input.categoryId, tx);
    return [...new Set(ids)].sort(byNumericId);
  }

  async assertEligibleWorkshops(
    input: { readonly categoryId: Id; readonly workshopIds: readonly Id[] },
    tx: TransactionContext,
  ): Promise<void> {
    const category = await this.queries.findCategoryStatus(input.categoryId, tx);
    if (!category || !category.isActive) throw new BusinessRuleException('INVALID_STATE');
    const eligible = await this.queries.areEligibleWorkshops(input, tx);
    if (!eligible) throw new BusinessRuleException('NO_ELIGIBLE_WORKSHOP');
  }

  async getProductImageAccess(
    input: { readonly productId: Id; readonly imageId: Id; readonly actorOrNull: TrustedActor | null },
    tx: TransactionContext,
  ): Promise<{ readonly canRead: boolean }> {
    return this.queries.getProductImageAccess(input, tx);
  }
}
