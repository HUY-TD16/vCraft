import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { IMediaContractResolver } from '../ports/contract-resolvers.port';
import type { OwnProductDto } from '../dtos/catalog-use-case.dtos';
import { assertCatalogArtisan } from '../helpers/catalog-actor.helper';
import { toOwnProductDto } from '../mappers/catalog-view.mapper';
import type { ICatalogQueryPort } from '../ports/queries/catalog-query.port';

export class GetArtisanProductUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ICatalogQueryPort,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: { readonly actor: AuthenticatedActor; readonly productId: Id }): Promise<OwnProductDto> {
    const workshopId = assertCatalogArtisan(input.actor);
    return this.txRunner.run(async (tx) => {
      const record = await this.queries.findOwnProduct(input.productId, workshopId, tx);
      if (!record) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      return toOwnProductDto(record, input.actor, tx, this.media.get());
    });
  }
}
