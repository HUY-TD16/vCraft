import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id, TrustedActor } from '../../../../../common/application/types/contract-types';
import type { PageResult } from '../../../../../common/application/types/pagination';
import type { CatalogProductRecord, CategoryQuery, OwnProductQuery, PublicProductQuery } from '../../dtos/catalog-use-case.dtos';
import type { Category } from '../../../domain/entities/category.entity';

export const CATALOG_QUERY_PORT = Symbol('CATALOG_QUERY_PORT');

export interface ICatalogQueryPort {
  findCategories(
    input: Required<Pick<CategoryQuery, 'page' | 'limit'>> & CategoryQuery,
    tx: TransactionContext,
  ): Promise<PageResult<Category>>;
  findCategoryStatus(categoryId: Id, tx: TransactionContext): Promise<{ readonly isActive: boolean } | null>;
  listPublicProducts(
    input: Required<Pick<PublicProductQuery, 'page' | 'limit'>> & PublicProductQuery,
    tx: TransactionContext,
  ): Promise<PageResult<CatalogProductRecord>>;
  findPublicProduct(productId: Id, tx: TransactionContext): Promise<CatalogProductRecord | null>;
  listOwnProducts(
    input: Required<Pick<OwnProductQuery, 'page' | 'limit'>> & OwnProductQuery & { readonly workshopId: Id },
    tx: TransactionContext,
  ): Promise<PageResult<CatalogProductRecord>>;
  findOwnProduct(productId: Id, workshopId: Id, tx: TransactionContext): Promise<CatalogProductRecord | null>;
  /** Active workshops with at least one published product in a published batch for this category, sorted by ID. */
  findEligibleWorkshopIds(categoryId: Id, tx: TransactionContext): Promise<readonly Id[]>;
  areEligibleWorkshops(input: { readonly categoryId: Id; readonly workshopIds: readonly Id[] }, tx: TransactionContext): Promise<boolean>;
  getProductImageAccess(input: {
    readonly productId: Id;
    readonly imageId: Id;
    readonly actorOrNull: TrustedActor | null;
  }, tx: TransactionContext): Promise<{ readonly canRead: boolean }>;
}
