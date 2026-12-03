import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { PublicProductDto } from '../dtos/catalog-use-case.dtos';
import { toPublicProductDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class GetPublicProductUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ICatalogQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly productId: Id }): Promise<PublicProductDto> {
    return this.txRunner.run(async (tx) => {
      const product = await this.queries.findPublicProduct(input.productId, tx);
      if (!product) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toPublicProductDto(product, tx, this.media.get());
    });
  }
}
