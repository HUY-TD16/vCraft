import type { TransactionContext } from '../../../../common/application/ports/transaction-runner';
import type { Id, AuthenticatedActor } from '../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import { assertTraceabilityReader } from './traceability-actor.helper';

export async function assertJournalHistoryAccess(input: {
  readonly actor: AuthenticatedActor;
  readonly batchId: Id;
  readonly entryId: Id;
  readonly queries: ITraceabilityQueryPort;
  readonly tx: TransactionContext;
}): Promise<void> {
  const batch = await input.queries.findBatchById(input.batchId, input.tx);
  if (!batch) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  assertTraceabilityReader(input.actor, batch.workshop_id);
  const entry = await input.queries.findJournalEntryById(input.entryId, input.tx);
  if (!entry || entry.batch_id !== batch.id) {
    throw new BusinessRuleException('RESOURCE_NOT_FOUND');
  }
}
