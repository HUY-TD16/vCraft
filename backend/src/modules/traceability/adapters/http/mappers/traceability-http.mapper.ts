import { Inject, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { TransactionRunner } from '../../../../../common/application/ports/transaction-runner';
import { TRANSACTION_RUNNER } from '../../../../../common/application/ports/transaction-runner';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import { MEDIA_CONTRACT, type IMediaContract } from '../../../../media/public/contracts/media.contract';
import type { JournalEntry } from '../../../domain/entities/journal-entry.entity';
import type { JournalEntryDto } from '../../../application/dtos/traceability-query.dtos';

@Injectable()
export class TraceabilityHttpMapper {
  constructor(
    @Inject(TRANSACTION_RUNNER) private readonly txRunner: TransactionRunner,
    @Inject(ModuleRef) private readonly moduleRef: ModuleRef,
  ) {}

  async toJournalEntryDto(entry: JournalEntry, actor: AuthenticatedActor): Promise<JournalEntryDto> {
    const media = this.moduleRef.get<IMediaContract>(MEDIA_CONTRACT, { strict: false });
    return this.txRunner.run(async tx => {
      const images = [];
      for (const imageId of entry.image_ids) {
        const image = await media.getImageDto({ imageId, contextType: 'journal_entry', contextId: entry.id, historyId: null, actorOrNull: actor }, tx);
        if (!image) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
        images.push(image);
      }
      return { id: entry.id, batch_id: entry.batch_id, stage: entry.stage, performed_at: entry.performed_at.toISOString(), notes: entry.notes, images, created_at: entry.created_at.toISOString(), updated_at: entry.updated_at.toISOString() };
    });
  }
}
