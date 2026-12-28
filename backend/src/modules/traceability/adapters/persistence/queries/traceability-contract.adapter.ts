import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma/client';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id, TrustedActor } from '../../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { ITraceabilityContract } from '../../../public/contracts/traceability.contract';
import type { ITraceabilityImageTargetContract } from '../../../public/contracts/traceability-image-target.contract';
import { bigintToId, idToBigInt, toBatchStatus } from '../mappers/traceability-persistence.mapper';

@Injectable()
export class PrismaTraceabilityContractAdapter implements ITraceabilityContract, ITraceabilityImageTargetContract {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async assertBatch(input: { batchId: Id; workshopId: Id; requirePublished: boolean }, tx: TransactionContext) {
    const client = this.runner.getClient(tx);
    const batchId = idToBigInt(input.batchId);
    await client.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT "id" FROM "Batch" WHERE "id" = ${batchId} FOR UPDATE`,
    );
    const row = await client.batch.findFirst({
      where: { id: batchId, workshop_id: idToBigInt(input.workshopId) },
      select: { id: true, workshop_id: true, status: true },
    });
    if (!row) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    const status = toBatchStatus(row.status);
    if (input.requirePublished && status !== 'published') throw new BusinessRuleException('INVALID_STATE');
    return { id: bigintToId(row.id), workshopId: bigintToId(row.workshop_id), status };
  }

  async assertOwnedBatches(input: { batchIds: readonly Id[]; workshopId: Id }, tx: TransactionContext) {
    const keys = [...new Set(input.batchIds)].map(idToBigInt).sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
    if (keys.length === 0) return [];
    const client = this.runner.getClient(tx);
    await client.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT "id" FROM "Batch" WHERE "id" IN (${Prisma.join(keys)}) ORDER BY "id" ASC FOR UPDATE`,
    );
    const rows = await client.batch.findMany({
      where: { id: { in: keys }, workshop_id: idToBigInt(input.workshopId) },
      orderBy: { id: 'asc' },
      select: { id: true, name: true, status: true, qr_token: true },
    });
    if (rows.length !== keys.length) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    return rows.map(row => {
      const status = toBatchStatus(row.status);
      return {
        id: bigintToId(row.id),
        name: row.name,
        status,
        traceUrl: status === 'published' ? `/api/v1/trace/${row.qr_token}` : null,
      };
    });
  }

  async getJournalImageAccess(input: { entryId: Id; imageId: Id; historyId: Id | null; actorOrNull: TrustedActor | null }, tx: TransactionContext): Promise<{ canRead: boolean }> {
    const client = this.runner.getClient(tx);
    const entryId = idToBigInt(input.entryId);
    const imageId = idToBigInt(input.imageId);
    const entry = await client.journalEntry.findUnique({
      where: { id: entryId },
      select: { batch: { select: { workshop_id: true, status: true } } },
    });
    if (!entry) return { canRead: false };

    if (input.historyId !== null) {
      const linked = await client.journalHistoryImage.findUnique({
        where: { history_id_image_id: { history_id: idToBigInt(input.historyId), image_id: imageId } },
        select: { history: { select: { journal_entry_id: true } } },
      });
      const isOwnerOrAdmin = input.actorOrNull?.role === 'admin'
        || (input.actorOrNull?.role === 'artisan' && input.actorOrNull.workshopId === bigintToId(entry.batch.workshop_id));
      return {
        canRead: !!linked && bigintToId(linked.history.journal_entry_id) === input.entryId && isOwnerOrAdmin,
      };
    }

    const linked = await client.image.findFirst({
      where: { id: imageId, context_type: 'journal_entry', context_id: entryId, is_attached: true, storage_state: 'ready' },
      select: { id: true },
    });
    const isOwnerOrAdmin = input.actorOrNull?.role === 'admin'
      || (input.actorOrNull?.role === 'artisan' && input.actorOrNull.workshopId === bigintToId(entry.batch.workshop_id));
    return { canRead: !!linked && (entry.batch.status === 'published' || isOwnerOrAdmin) };
  }

  async canManageJournalImageTarget(
    input: { readonly entryId: Id; readonly workshopId: Id },
    tx: TransactionContext,
  ): Promise<boolean> {
    let entryId: bigint;
    let workshopId: bigint;
    try {
      entryId = idToBigInt(input.entryId);
      workshopId = idToBigInt(input.workshopId);
    } catch {
      return false;
    }
    const row = await this.runner.getClient(tx).journalEntry.findFirst({
      where: { id: entryId, batch: { workshop_id: workshopId } },
      select: { id: true },
    });
    return row !== null;
  }
}
