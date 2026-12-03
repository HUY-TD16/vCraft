import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { OwnProductDto } from '../dtos/catalog-use-case.dtos';
import { assertCatalogArtisan, assertOwnedProduct } from '../helpers/catalog-actor.helper';
import { toOwnProductDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';
import type { IProductRepository } from '../ports/repositories/catalog-repositories.port';
import type { IMediaContractResolver, ITraceabilityContractResolver } from '../ports/contract-resolvers.port';

export class ChangeProductStatusUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly products: IProductRepository,
    private readonly queries: ICatalogQueryPort,
    private readonly traceability: ITraceabilityContractResolver,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly productId: Id; readonly status: 'published' | 'hidden'; readonly now?: Date }): Promise<OwnProductDto> {
    const workshopId = assertCatalogArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const current = await this.products.lockById(input.productId, tx);
      if (!current) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedProduct(current.workshop_id, workshopId);

      const updated = input.status === 'hidden'
        ? current.hide(now)
        : current.publish({
            batchStatus: (await this.traceability.get().assertBatch({
              batchId: current.batch_id,
              workshopId,
              requirePublished: false,
            }, tx)).status,
            now,
          });
      const saved = await this.products.update(updated, tx);
      const record = await this.queries.findOwnProduct(saved.id, workshopId, tx);
      if (!record) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toOwnProductDto(record, input.actor, tx, this.media.get());
    });
  }
}
