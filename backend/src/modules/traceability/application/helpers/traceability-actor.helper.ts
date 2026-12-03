import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { AuthenticatedActor } from '../../../../common/application/types/contract-types';

export function assertTraceabilityArtisan(actor: AuthenticatedActor): string {
  if (actor.sessionLevel === 'temp_password') {
    throw new BusinessRuleException('TEMP_PASSWORD_RESTRICTED');
  }
  if (actor.role !== 'artisan') {
    throw new BusinessRuleException('PERMISSION_DENIED');
  }
  if (actor.workshopId === null) {
    throw new BusinessRuleException('PERMISSION_DENIED');
  }
  return actor.workshopId;
}

export function assertTraceabilityAdmin(actor: AuthenticatedActor): void {
  if (actor.sessionLevel === 'temp_password') {
    throw new BusinessRuleException('TEMP_PASSWORD_RESTRICTED');
  }
  if (actor.role !== 'admin') {
    throw new BusinessRuleException('PERMISSION_DENIED');
  }
}

export function assertOwnedBatchWorkshop(
  batchWorkshopId: string,
  actorWorkshopId: string,
): void {
  if (batchWorkshopId !== actorWorkshopId) {
    // Hide another workshop's batch, following the project's anti-IDOR rule.
    throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  }
}

export function assertTraceabilityReader(
  actor: AuthenticatedActor,
  batchWorkshopId: string,
): void {
  if (actor.role === 'admin') {
    assertTraceabilityAdmin(actor);
    return;
  }
  const workshopId = assertTraceabilityArtisan(actor);
  assertOwnedBatchWorkshop(batchWorkshopId, workshopId);
}
