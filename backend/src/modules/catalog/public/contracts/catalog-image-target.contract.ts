import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../common/application/types/contract-types';

export const CATALOG_IMAGE_TARGET_CONTRACT = Symbol('CATALOG_IMAGE_TARGET_CONTRACT');

export interface ICatalogImageTargetContract {
  canManageProductImageTarget(
    input: { readonly productId: Id; readonly workshopId: Id },
    tx: TransactionContext,
  ): Promise<boolean>;
}
