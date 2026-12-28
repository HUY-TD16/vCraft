import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { createPageResult, toPrismaOffset } from '../../../../../common/application/types/pagination';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { ITraceabilityQueryPort } from '../../../application/ports/queries/traceability-query.port';
import type { AdminBatchRecord, JournalHistoryRecord } from '../../../application/dtos/traceability-query.dtos';
import type { Batch } from '../../../domain/entities/batch.entity';
import type { JournalEntry } from '../../../domain/entities/journal-entry.entity';
import type { BatchStatus } from '../../../domain/value-objects/batch-status';
import { bigintToId, idToBigInt, toBatchEntity, toJournalEditHistoryEntity, toJournalEntryEntity } from '../mappers/traceability-persistence.mapper';
import { findCurrentJournalImageIds } from './journal-entry-images.query';

@Injectable()
export class PrismaTraceabilityQueryAdapter implements ITraceabilityQueryPort {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async findArtisanBatches(input: { workshopId: Id; status?: BatchStatus; search?: string; page: number; limit: number }, tx: TransactionContext) {
    const client = this.runner.getClient(tx);
    const where = {
      workshop_id: idToBigInt(input.workshopId),
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { name: { contains: input.search, mode: 'insensitive' as const } } : {}),
    };
    const offset = toPrismaOffset(input);
    const [total, rows] = await Promise.all([
      client.batch.count({ where }),
      client.batch.findMany({
        where,
        orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
        ...offset,
      }),
    ]);
    return createPageResult(rows.map(toBatchEntity), total, input);
  }

  async findAdminBatches(input: { workshopId?: Id; status?: BatchStatus; search?: string; page: number; limit: number }, tx: TransactionContext) {
    const client = this.runner.getClient(tx);
    const where = {
      ...(input.workshopId ? { workshop_id: idToBigInt(input.workshopId) } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { name: { contains: input.search, mode: 'insensitive' as const } } : {}),
    };
    const offset = toPrismaOffset(input);
    const [total, rows] = await Promise.all([
      client.batch.count({ where }),
      client.batch.findMany({
        where,
        include: { workshop: { select: { id: true, name: true } } },
        orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
        ...offset,
      }),
    ]);
    const records: AdminBatchRecord[] = rows.map(row => ({
      batch: toBatchEntity(row),
      workshop: { id: bigintToId(row.workshop.id), name: row.workshop.name },
    }));
    return createPageResult(records, total, input);
  }

  async findBatchById(batchId: Id, tx: TransactionContext): Promise<Batch | null> {
    const row = await this.runner.getClient(tx).batch.findUnique({ where: { id: idToBigInt(batchId) } });
    return row ? toBatchEntity(row) : null;
  }

  async findPublishedBatchByQrToken(qrToken: string, tx: TransactionContext): Promise<Batch | null> {
    const row = await this.runner.getClient(tx).batch.findFirst({ where: { qr_token: qrToken, status: 'published' } });
    return row ? toBatchEntity(row) : null;
  }

  async findJournalEntries(input: { batchId: Id; page: number; limit: number }, tx: TransactionContext) {
    const client = this.runner.getClient(tx);
    const where = { batch_id: idToBigInt(input.batchId) };
    const offset = toPrismaOffset(input);
    const [total, rows] = await Promise.all([
      client.journalEntry.count({ where }),
      client.journalEntry.findMany({
        where,
        orderBy: [{ performed_at: 'asc' }, { id: 'asc' }],
        ...offset,
      }),
    ]);
    const entries = await Promise.all(rows.map(async row =>
      toJournalEntryEntity(row, await findCurrentJournalImageIds(client, row.id)),
    ));
    return createPageResult(entries, total, input);
  }

  async findJournalEntryById(entryId: Id, tx: TransactionContext): Promise<JournalEntry | null> {
    const client = this.runner.getClient(tx);
    const row = await client.journalEntry.findUnique({ where: { id: idToBigInt(entryId) } });
    return row ? toJournalEntryEntity(row, await findCurrentJournalImageIds(client, row.id)) : null;
  }

  async findJournalHistory(input: { entryId: Id; page: number; limit: number }, tx: TransactionContext) {
    const client = this.runner.getClient(tx);
    const where = { journal_entry_id: idToBigInt(input.entryId) };
    const offset = toPrismaOffset(input);
    const [total, rows] = await Promise.all([
      client.journalEditHistory.count({ where }),
      client.journalEditHistory.findMany({
        where,
        include: {
          editedBy: { select: { id: true, display_name: true } },
          journalHistoryImages: { orderBy: { position: 'asc' }, select: { image_id: true } },
        },
        orderBy: [{ edited_at: 'desc' }, { id: 'desc' }],
        ...offset,
      }),
    ]);
    const records: JournalHistoryRecord[] = rows.map(row => ({
      history: toJournalEditHistoryEntity(row, row.journalHistoryImages.map(link => link.image_id)),
      editor: { id: bigintToId(row.editedBy.id), display_name: row.editedBy.display_name },
    }));
    return createPageResult(records, total, input);
  }

  async findJournalHistoryById(entryId: Id, historyId: Id, tx: TransactionContext): Promise<JournalHistoryRecord | null> {
    const row = await this.runner.getClient(tx).journalEditHistory.findFirst({
      where: { id: idToBigInt(historyId), journal_entry_id: idToBigInt(entryId) },
      include: {
        editedBy: { select: { id: true, display_name: true } },
        journalHistoryImages: { orderBy: { position: 'asc' }, select: { image_id: true } },
      },
    });
    return row ? {
      history: toJournalEditHistoryEntity(row, row.journalHistoryImages.map(link => link.image_id)),
      editor: { id: bigintToId(row.editedBy.id), display_name: row.editedBy.display_name },
    } : null;
  }

  async findLatestTraceUpdateAt(batchId: Id, tx: TransactionContext): Promise<Date> {
    const row = await this.runner.getClient(tx).batch.findUnique({
      where: { id: idToBigInt(batchId) },
      select: {
        updated_at: true,
        journalEntries: {
          select: { updated_at: true },
          orderBy: { updated_at: 'desc' },
          take: 1,
        },
      },
    });
    if (!row) throw new Error('Batch disappeared during trace query');
    const latestEntryUpdate = row.journalEntries[0]?.updated_at;
    return latestEntryUpdate && latestEntryUpdate > row.updated_at ? latestEntryUpdate : row.updated_at;
  }

}
