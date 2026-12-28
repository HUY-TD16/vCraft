import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import { InvalidCatalogStateError } from '../../domain/errors/catalog-domain.errors';
import type { OwnProductDto, ProductWriteCommand } from '../dtos/catalog-use-case.dtos';
import { assertCatalogArtisan, assertOwnedProduct } from '../helpers/catalog-actor.helper';
import { toOwnProductDto } from '../mappers/catalog-view.mapper';
import type { IMediaContractResolver, ITraceabilityContractResolver } from '../ports/contract-resolvers.port';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';
import type { ICategoryRepository, IProductRepository } from '../ports/repositories/catalog-repositories.port';

export class UpdateProductUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly categories: ICategoryRepository,
    private readonly products: IProductRepository,
    private readonly queries: ICatalogQueryPort,
    private readonly traceability: ITraceabilityContractResolver,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly productId: Id; readonly write: ProductWriteCommand; readonly now?: Date }): Promise<OwnProductDto> {
    const workshopId = assertCatalogArtisan(input.actor);
    const now = input.now ?? new Date();
    return this.txRunner.run(async (tx) => {
      const current = await this.products.lockById(input.productId, tx);
      if (!current) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      assertOwnedProduct(current.workshop_id, workshopId);

      if (input.write.categoryId !== current.category_id) {
        const category = await this.categories.lockById(input.write.categoryId, tx);
        if (!category) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
        if (!category.is_active) throw new InvalidCatalogStateError('An inactive category cannot be selected.', { field: 'category_id' });
      }

      const traceability = this.traceability.get();
      // Lock distinct batches in ascending numeric ID order to prevent deadlocks when two updates swap batches.
      let selectedBatch: Awaited<ReturnType<typeof traceability.assertBatch>>;
      let currentBatch: Awaited<ReturnType<typeof traceability.assertBatch>>;
      if (input.write.batchId === current.batch_id) {
        selectedBatch = await traceability.assertBatch({
          batchId: input.write.batchId,
          workshopId,
          requirePublished: false,
        }, tx);
        currentBatch = selectedBatch;
      } else if (BigInt(current.batch_id) < BigInt(input.write.batchId)) {
        currentBatch = await traceability.assertBatch({
          batchId: current.batch_id,
          workshopId,
          requirePublished: false,
        }, tx);
        selectedBatch = await traceability.assertBatch({
          batchId: input.write.batchId,
          workshopId,
          requirePublished: false,
        }, tx);
      } else {
        selectedBatch = await traceability.assertBatch({
          batchId: input.write.batchId,
          workshopId,
          requirePublished: false,
        }, tx);
        currentBatch = await traceability.assertBatch({
          batchId: current.batch_id,
          workshopId,
          requirePublished: false,
        }, tx);
      }

      const updated = current.update({
        write: {
          batch_id: input.write.batchId,
          category_id: input.write.categoryId,
          name: input.write.name,
          price: input.write.price,
          description: input.write.description,
          image_ids: input.write.imageIds,
        },
        currentBatchStatus: currentBatch.status,
        selectedBatchStatus: selectedBatch.status,
        now,
      });
      const saved = await this.products.update(updated, tx);
      await this.media.get().replaceImages({
        contextType: 'product', contextId: saved.id, workshopId, imageIds: saved.image_ids, actor: input.actor,
      }, tx);
      const record = await this.queries.findOwnProduct(saved.id, workshopId, tx);
      if (!record) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toOwnProductDto(record, input.actor, tx, this.media.get());
    });
  }
}
