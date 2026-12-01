import { randomBytes } from 'node:crypto';
import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { Batch } from '../../domain/entities/batch.entity';
import type { CreateBatchCommand } from '../dtos/traceability-use-case.dtos';
import type { IBatchRepository } from '../ports/repositories/traceability-repositories.port';
import { assertTraceabilityArtisan } from '../helpers/traceability-actor.helper';

export class CreateBatchUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly batches: IBatchRepository,
    private readonly createQrToken: () => string = () => randomBytes(32).toString('base64url'),
  ) {}

  async execute(input: CreateBatchCommand): Promise<Batch> {
    const workshopId = assertTraceabilityArtisan(input.actor);
    const now = input.now ?? new Date();
    const batch = Batch.reconstitute({
      id: '1', // Placeholder; the repository uses the database-generated ID on insert.
      workshop_id: workshopId,
      name: input.name,
      qr_token: this.createQrToken(),
      status: 'draft',
      published_at: null,
      created_at: now,
      updated_at: now,
    });
    return this.txRunner.run((tx) => this.batches.createDraft(batch, tx));
  }
}
