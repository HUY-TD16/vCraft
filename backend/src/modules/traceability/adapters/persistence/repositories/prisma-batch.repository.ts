import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma/client';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { IBatchRepository } from '../../../application/ports/repositories/traceability-repositories.port';
import type { Batch } from '../../../domain/entities/batch.entity';
import { idToBigInt, toBatchEntity } from '../mappers/traceability-persistence.mapper';

@Injectable()
export class PrismaBatchRepository implements IBatchRepository {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async createDraft(batch: Batch, tx: TransactionContext): Promise<Batch> {
    const client = this.runner.getClient(tx);
    const row = await client.batch.create({
      data: {
        workshop_id: idToBigInt(batch.workshop_id),
        name: batch.name,
        qr_token: batch.qr_token,
        status: 'draft',
      },
    });
    return toBatchEntity(row);
  }

  async lockById(batchId: Id, tx: TransactionContext): Promise<Batch | null> {
    const client = this.runner.getClient(tx);
    const key = idToBigInt(batchId);
    const locked = await client.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT "id" FROM "Batch" WHERE "id" = ${key} FOR UPDATE`,
    );
    if (locked.length === 0) return null;
    const row = await client.batch.findUnique({ where: { id: key } });
    return row ? toBatchEntity(row) : null;
  }

  async update(batch: Batch, tx: TransactionContext): Promise<Batch> {
    const row = await this.runner.getClient(tx).batch.update({
      where: { id: idToBigInt(batch.id) },
      data: { name: batch.name, status: batch.status, published_at: batch.published_at },
    });
    return toBatchEntity(row);
  }

  countJournalEntries(batchId: Id, tx: TransactionContext): Promise<number> {
    return this.runner.getClient(tx).journalEntry.count({
      where: { batch_id: idToBigInt(batchId) },
    });
  }
}
