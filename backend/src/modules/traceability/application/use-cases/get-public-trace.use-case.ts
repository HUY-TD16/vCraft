import type { TransactionRunner } from '../../../../common/application/ports/transaction-runner';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';
import type { JournalEntryDto, PublicTraceDto } from '../dtos/traceability-query.dtos';
import type { ITraceabilityQueryPort } from '../ports/queries/traceability-query.port';
import type { IMediaContractResolver, IWorkshopContractResolver } from '../ports/contract-resolvers.port';
import { normalizeTraceabilityPagination } from '../helpers/traceability-pagination.helper';
import { toJournalEntryDto } from '../mappers/traceability-view.mapper';

export class GetPublicTraceUseCase {
  constructor(
    private readonly txRunner: TransactionRunner,
    private readonly queries: ITraceabilityQueryPort,
    private readonly workshops: IWorkshopContractResolver,
    private readonly media: IMediaContractResolver,
  ) {}

  async execute(input: {
    readonly qrToken: string;
    readonly page?: number;
    readonly limit?: number;
  }): Promise<PublicTraceDto> {
    const pagination = normalizeTraceabilityPagination(input.page, input.limit);
    return this.txRunner.run(async (tx) => {
      const batch = await this.queries.findPublishedBatchByQrToken(input.qrToken, tx);
      if (!batch || batch.status !== 'published') {
        throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      }

      const workshop = await this.workshops.get().getWorkshopSummary(batch.workshop_id);
      if (!workshop) throw new BusinessRuleException('RESOURCE_NOT_FOUND');

      const entries = await this.queries.findJournalEntries({ batchId: batch.id, ...pagination }, tx);
      const journalEntries: JournalEntryDto[] = [];
      const media = this.media.get();
      for (const entry of entries.data) {
        journalEntries.push(await toJournalEntryDto(entry, null, tx, media));
      }

      const latestUpdate = await this.queries.findLatestTraceUpdateAt(batch.id, tx);
      const profileAvailable = workshop.status === 'active' && workshop.isProfilePublic;
      return Object.freeze({
        batch_name: batch.name,
        published_at: batch.published_at!.toISOString(),
        updated_at: latestUpdate.toISOString(),
        workshop: Object.freeze({
          name: workshop.name,
          is_profile_available: profileAvailable,
          profile_url: profileAvailable ? `/api/v1/workshops/${workshop.id}` : null,
        }),
        journal_entries: Object.freeze(journalEntries),
        journal_pagination: entries.pagination,
        disclaimer: 'Nhật ký sản xuất do hộ gia đình tự chịu trách nhiệm cung cấp nội dung.',
      });
    });
  }
}
