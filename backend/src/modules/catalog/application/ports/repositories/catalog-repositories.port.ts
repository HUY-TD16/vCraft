import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import type { Category } from '../../../domain/entities/category.entity';
import type { Product } from '../../../domain/entities/product.entity';

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');
export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

export interface ICategoryRepository {
  create(category: Category, tx: TransactionContext): Promise<Category>;
  lockById(categoryId: Id, tx: TransactionContext): Promise<Category | null>;
  update(category: Category, tx: TransactionContext): Promise<Category>;
  isReferenced(categoryId: Id, tx: TransactionContext): Promise<boolean>;
  delete(categoryId: Id, tx: TransactionContext): Promise<void>;
}

export interface IProductRepository {
  /** Persists a draft; the repository replaces the placeholder ID with the generated database ID. */
  create(product: Product, tx: TransactionContext): Promise<Product>;
  lockById(productId: Id, tx: TransactionContext): Promise<Product | null>;
  update(product: Product, tx: TransactionContext): Promise<Product>;
  isReferenced(productId: Id, tx: TransactionContext): Promise<boolean>;
  delete(productId: Id, tx: TransactionContext): Promise<void>;
}
