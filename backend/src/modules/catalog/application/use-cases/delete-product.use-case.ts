import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import { assertCatalogArtisan, assertOwnedProduct } from '../helpers/catalog-actor.helper';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { IProductRepository } from '../ports/repositories/catalog-repositories.port';

export class DeleteProductUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly products: IProductRepository,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly productId: Id }): Promise<void> {
    const workshopId = assertCatalogArtisan(input.actor);
    await this.txRunner.run(async (tx) => {
      const product = await this.products.lockById(input.productId, tx);
      if (!product) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedProduct(product.workshop_id, workshopId);
      product.assertCanDelete(await this.products.isReferenced(product.id, tx));
      await this.media.get().replaceImages({
        contextType: 'product',
        contextId: product.id,
        workshopId,
        imageIds: [],
        actor: input.actor,
      }, tx);
      await this.products.delete(product.id, tx);
    });
  }
}
