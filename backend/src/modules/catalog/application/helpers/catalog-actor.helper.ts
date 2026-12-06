import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { AuthenticatedActor, Id } from '../../../../common/application/types/contract-types';

export function assertCatalogAdmin(actor: AuthenticatedActor): void {
  if (actor.sessionLevel === 'temp_password') throw new BusinessRuleException('TEMP_PASSWORD_RESTRICTED');
  if (actor.role !== 'admin') throw new BusinessRuleException('PERMISSION_DENIED');
}

export function assertCatalogArtisan(actor: AuthenticatedActor): Id {
  if (actor.sessionLevel === 'temp_password') throw new BusinessRuleException('TEMP_PASSWORD_RESTRICTED');
  if (actor.role !== 'artisan' || actor.workshopId === null) {
    throw new BusinessRuleException('PERMISSION_DENIED');
  }
  return actor.workshopId;
}

export function assertOwnedProduct(productWorkshopId: Id, actorWorkshopId: Id): void {
  if (productWorkshopId !== actorWorkshopId) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
}
