import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../common/application/types/contract-types';
import type {
  AssertEligibleWorkshopsInput,
  FindEligibleWorkshopIdsInput,
  GetProductImageAccessInput,
  ProductImageAccessDto,
} from '../dtos/catalog.dto';

export const CATALOG_CONTRACT = Symbol('CATALOG_CONTRACT');

export interface ICatalogContract {
  findEligibleWorkshopIds(input: FindEligibleWorkshopIdsInput, tx: TransactionContext): Promise<Id[]>;
  assertEligibleWorkshops(input: AssertEligibleWorkshopsInput, tx: TransactionContext): Promise<void>;
  getProductImageAccess(input: GetProductImageAccessInput, tx: TransactionContext): Promise<ProductImageAccessDto>;
}
