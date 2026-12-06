import type { Id, TrustedActor } from '../../../../common/application/types/contract-types';

/** Input to find active workshops that currently offer a published product in a category. */
export interface FindEligibleWorkshopIdsInput {
  readonly categoryId: Id;
}

/** Input used to recheck workshop eligibility inside the caller's transaction. */
export interface AssertEligibleWorkshopsInput {
  readonly categoryId: Id;
  readonly workshopIds: readonly Id[];
}

/** Input to authorize reading one current product image. */
export interface GetProductImageAccessInput {
  readonly productId: Id;
  readonly imageId: Id;
  readonly actorOrNull: TrustedActor | null;
}

export interface ProductImageAccessDto {
  readonly canRead: boolean;
}
