import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../../common/application/ports/transaction-runner';
import type { Id } from '../../../../../common/application/types/contract-types';
import { PrismaTransactionRunner } from '../../../../../infrastructure/database/transactions/prisma-transaction-runner';
import type { IJournalEditHistoryRepository } from '../../../application/ports/repositories/traceability-repositories.port';
import type { JournalEditHistory } from '../../../domain/entities/journal-edit-history.entity';
import { idToBigInt, toJournalEditHistoryEntity } from '../mappers/traceability-persistence.mapper';

@Injectable()
export class PrismaJournalEditHistoryRepository implements IJournalEditHistoryRepository {
  constructor(@Inject(PrismaTransactionRunner) private readonly runner: PrismaTransactionRunner) {}

  async create(history: JournalEditHistory, tx: TransactionContext): Promise<JournalEditHistory & { readonly id: Id }> {
    const row = await this.runner.getClient(tx).journalEditHistory.create({
      data: {
        journal_entry_id: idToBigInt(history.journal_entry_id),
        edited_by: idToBigInt(history.edited_by),
        prev_stage: history.prev_stage,
        prev_performed_at: history.prev_performed_at,
        prev_notes: history.prev_notes,
        edited_at: history.edited_at,
      },
    });
    return toJournalEditHistoryEntity(row, []);
  }
}
