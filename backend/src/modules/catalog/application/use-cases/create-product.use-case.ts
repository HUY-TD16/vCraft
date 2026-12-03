import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import { Product } from '../../domain/entities/product.entity';
import { InvalidCatalogStateError } from '../../domain/errors/catalog-domain.errors';
import type { OwnProductDto, ProductWriteCommand } from '../dtos/catalog-use-case.dtos';
import { assertCatalogArtisan } from '../helpers/catalog-actor.helper';
import type { IMediaContractResolver, ITraceabilityContractResolver } from '../ports/contract-resolvers.port';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';
import type { ICategoryRepository, IProductRepository } from '../ports/repositories/catalog-repositories.port';
import { toOwnProductDto } from '../mappers/catalog-view.mapper';

export class CreateProductUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly categories: ICategoryRepository,
    private readonly products: IProductRepository,
    private readonly queries: ICatalogQueryPort,
    private readonly traceability: ITraceabilityContractResolver,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly write: ProductWriteCommand; readonly now?: Date }): Promise<OwnProductDto> {
    const workshopId = assertCatalogArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const category = await this.categories.lockById(input.write.categoryId, tx);
      if (!category) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      if (!category.is_active) throw new InvalidCatalogStateError('An inactive category cannot be selected.', { field: 'category_id' });
      await this.traceability.get().assertBatch({
        batchId: input.write.batchId,
        workshopId,
        requirePublished: false,
      }, tx);
      const product = Product.create({
        id: '1',
        workshop_id: workshopId,
        batch_id: input.write.batchId,
        category_id: input.write.categoryId,
        name: input.write.name,
        price: input.write.price,
        description: input.write.description,
        created_at: now,
        updated_at: now,
        image_ids: input.write.imageIds,
      });
      const created = await this.products.create(product, tx);
      await this.media.get().replaceImages({
        contextType: 'product', contextId: created.id, workshopId, imageIds: created.image_ids, actor: input.actor,
      }, tx);
      const record = await this.queries.findOwnProduct(created.id, workshopId, tx);
      if (!record) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toOwnProductDto(record, input.actor, tx, this.media.get());
    });
  }
}
