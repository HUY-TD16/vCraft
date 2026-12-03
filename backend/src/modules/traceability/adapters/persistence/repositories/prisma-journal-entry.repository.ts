import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma/client';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { IJournalEntryRepository } from '../../../application/ports/repositories/traceability-repositories.port';
import type { JournalEntry } from '../../../domain/entities/journal-entry.entity';
import { idToBigInt, toJournalEntryEntity } from '../mappers/traceability-persistence.mapper';
import { findCurrentJournalImageIds } from '../queries/journal-entry-images.query';

@Injectable()
export class PrismaJournalEntryRepository implements IJournalEntryRepository {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async create(entry: JournalEntry, tx: TransactionContext): Promise<JournalEntry> {
    const client = this.runner.getClient(tx);
    const row = await client.journalEntry.create({
      data: {
        batch_id: idToBigInt(entry.batch_id),
        performed_by: idToBigInt(entry.performed_by),
        stage: entry.stage,
        performed_at: entry.performed_at,
        notes: entry.notes,
      },
    });
    // Media attaches these IDs immediately after creation in this same transaction.
    return toJournalEntryEntity(row, entry.image_ids.map(idToBigInt));
  }

  async lockById(entryId: Id, tx: TransactionContext): Promise<JournalEntry | null> {
    const client = this.runner.getClient(tx);
    const key = idToBigInt(entryId);
    const locked = await client.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT "id" FROM "JournalEntry" WHERE "id" = ${key} FOR UPDATE`,
    );
    if (locked.length === 0) return null;
    const row = await client.journalEntry.findUnique({ where: { id: key } });
    if (!row) return null;
    const imageIds = await findCurrentJournalImageIds(client, row.id);
    return toJournalEntryEntity(row, imageIds);
  }

  async update(entry: JournalEntry, tx: TransactionContext): Promise<JournalEntry> {
    const client = this.runner.getClient(tx);
    const row = await client.journalEntry.update({
      where: { id: idToBigInt(entry.id) },
      data: { stage: entry.stage, performed_at: entry.performed_at, notes: entry.notes },
    });
    const imageIds = await findCurrentJournalImageIds(client, row.id);
    return toJournalEntryEntity(row, imageIds);
  }

  async delete(entryId: Id, tx: TransactionContext): Promise<void> {
    await this.runner.getClient(tx).journalEntry.delete({ where: { id: idToBigInt(entryId) } });
  }
}
