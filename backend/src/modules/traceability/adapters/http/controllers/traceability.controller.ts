import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Inject, Param, Post, Put, Query } from '@nestjs/common';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import { Public, Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { TRACEABILITY_USE_CASES } from '../../../application/traceability-application.providers';
import type { Batch } from '../../../domain/entities/batch.entity';
import { toBatchDto } from '../../../application/mappers/traceability-view.mapper';
import type { CreateBatchUseCase } from '../../../application/use-cases/create-batch.use-case';
import type { RenameBatchUseCase } from '../../../application/use-cases/rename-batch.use-case';
import type { PublishBatchUseCase } from '../../../application/use-cases/publish-batch.use-case';
import type { CreateJournalEntryUseCase } from '../../../application/use-cases/create-journal-entry.use-case';
import type { EditJournalEntryUseCase } from '../../../application/use-cases/edit-journal-entry.use-case';
import type { DeleteJournalEntryUseCase } from '../../../application/use-cases/delete-journal-entry.use-case';
import type { ListArtisanBatchesUseCase } from '../../../application/use-cases/list-artisan-batches.use-case';
import type { GetArtisanBatchUseCase } from '../../../application/use-cases/get-artisan-batch.use-case';
import type { ListAdminBatchesUseCase } from '../../../application/use-cases/list-admin-batches.use-case';
import type { GetAdminBatchUseCase } from '../../../application/use-cases/get-admin-batch.use-case';
import type { ListBatchJournalEntriesUseCase } from '../../../application/use-cases/list-batch-journal-entries.use-case';
import type { ListJournalHistoryUseCase } from '../../../application/use-cases/list-journal-history.use-case';
import type { GetJournalHistoryUseCase } from '../../../application/use-cases/get-journal-history.use-case';
import type { GetPublicTraceUseCase } from '../../../application/use-cases/get-public-trace.use-case';
import { AdminBatchQueryDto, ArtisanBatchQueryDto, CreateBatchDto, HistoryQueryDto, JournalQueryDto, JournalWriteDto, PublishBatchDto, PublicTraceQueryDto, RenameBatchDto } from '../dtos/traceability.dto';
import { TraceabilityHttpMapper } from '../mappers/traceability-http.mapper';

function routeId(value: string): string {
  if (!/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) throw new BusinessRuleException('INVALID_INPUT');
  return BigInt(value).toString();
}
function journalWrite(body: JournalWriteDto) {
  return { stage: body.stage, performed_at: new Date(body.performed_at), notes: body.notes, image_ids: body.image_ids };
}

@Controller('artisan/batches')
@Roles('artisan')
@SessionLevels('normal')
export class ArtisanTraceabilityController {
  constructor(
    @Inject(TRACEABILITY_USE_CASES.CREATE_BATCH) private readonly createBatch: CreateBatchUseCase,
    @Inject(TRACEABILITY_USE_CASES.RENAME_BATCH) private readonly renameBatch: RenameBatchUseCase,
    @Inject(TRACEABILITY_USE_CASES.PUBLISH_BATCH) private readonly publishBatch: PublishBatchUseCase,
    @Inject(TRACEABILITY_USE_CASES.CREATE_JOURNAL_ENTRY) private readonly createEntry: CreateJournalEntryUseCase,
    @Inject(TRACEABILITY_USE_CASES.EDIT_JOURNAL_ENTRY) private readonly editEntry: EditJournalEntryUseCase,
    @Inject(TRACEABILITY_USE_CASES.DELETE_JOURNAL_ENTRY) private readonly deleteEntry: DeleteJournalEntryUseCase,
    @Inject(TRACEABILITY_USE_CASES.LIST_ARTISAN_BATCHES) private readonly listBatches: ListArtisanBatchesUseCase,
    @Inject(TRACEABILITY_USE_CASES.GET_ARTISAN_BATCH) private readonly getBatch: GetArtisanBatchUseCase,
    @Inject(TRACEABILITY_USE_CASES.LIST_BATCH_JOURNAL_ENTRIES) private readonly listEntries: ListBatchJournalEntriesUseCase,
    @Inject(TraceabilityHttpMapper) private readonly mapper: TraceabilityHttpMapper,
  ) {}

  @Get() @Header('Cache-Control', 'no-store') list(@CurrentActor() actor: AuthenticatedActor, @Query() query: ArtisanBatchQueryDto) { return this.listBatches.execute({ actor, ...query }); }
  @Post() @HttpCode(HttpStatus.CREATED) @Header('Cache-Control', 'no-store') async create(@CurrentActor() actor: AuthenticatedActor, @Body() body: CreateBatchDto) { return toBatchDto(await this.createBatch.execute({ actor, name: body.name })); }
  @Get(':id') @Header('Cache-Control', 'no-store') get(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) { return this.getBatch.execute({ actor, batchId: routeId(id) }); }
  @Put(':id') @Header('Cache-Control', 'no-store') async rename(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Body() body: RenameBatchDto) { return toBatchDto(await this.renameBatch.execute({ actor, batchId: routeId(id), name: body.name })); }
  @Post(':id/publish') @HttpCode(HttpStatus.OK) @Header('Cache-Control', 'no-store') async publish(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Body() _body: PublishBatchDto) { return toBatchDto(await this.publishBatch.execute({ actor, batchId: routeId(id) })); }
  @Get(':id/journal') @Header('Cache-Control', 'no-store') journal(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Query() query: JournalQueryDto) { return this.listEntries.execute({ actor, batchId: routeId(id), page: query.page, limit: query.limit }); }
  @Post(':id/journal') @HttpCode(HttpStatus.CREATED) @Header('Cache-Control', 'no-store') async addJournal(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Body() body: JournalWriteDto) { const entry = await this.createEntry.execute({ actor, batchId: routeId(id), write: journalWrite(body) }); return this.mapper.toJournalEntryDto(entry, actor); }
  @Put(':id/journal/:entryId') @Header('Cache-Control', 'no-store') async editJournal(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Param('entryId') entryId: string, @Body() body: JournalWriteDto) { const entry = await this.editEntry.execute({ actor, batchId: routeId(id), entryId: routeId(entryId), write: journalWrite(body) }); return this.mapper.toJournalEntryDto(entry, actor); }
  @Delete(':id/journal/:entryId') @HttpCode(HttpStatus.NO_CONTENT) @Header('Cache-Control', 'no-store') async deleteJournal(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Param('entryId') entryId: string): Promise<void> { await this.deleteEntry.execute({ actor, batchId: routeId(id), entryId: routeId(entryId) }); }
}

@Controller('admin/batches')
@Roles('admin')
@SessionLevels('normal')
export class AdminTraceabilityController {
  constructor(@Inject(TRACEABILITY_USE_CASES.LIST_ADMIN_BATCHES) private readonly listBatches: ListAdminBatchesUseCase, @Inject(TRACEABILITY_USE_CASES.GET_ADMIN_BATCH) private readonly getBatch: GetAdminBatchUseCase, @Inject(TRACEABILITY_USE_CASES.LIST_BATCH_JOURNAL_ENTRIES) private readonly listEntries: ListBatchJournalEntriesUseCase) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentActor() actor: AuthenticatedActor, @Query() query: AdminBatchQueryDto) { return this.listBatches.execute({ actor, workshopId: query.workshop_id, status: query.status, search: query.search, page: query.page, limit: query.limit }); }
  @Get(':id') @Header('Cache-Control', 'no-store') get(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) { return this.getBatch.execute({ actor, batchId: routeId(id) }); }
  @Get(':id/journal') @Header('Cache-Control', 'no-store') journal(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Query() query: JournalQueryDto) { return this.listEntries.execute({ actor, batchId: routeId(id), page: query.page, limit: query.limit }); }
}

@Controller('batches/:id/journal/:entryId/history')
@Roles('artisan', 'admin')
@SessionLevels('normal')
export class TraceabilityHistoryController {
  constructor(@Inject(TRACEABILITY_USE_CASES.LIST_JOURNAL_HISTORY) private readonly listHistory: ListJournalHistoryUseCase, @Inject(TRACEABILITY_USE_CASES.GET_JOURNAL_HISTORY) private readonly getHistory: GetJournalHistoryUseCase) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Param('entryId') entryId: string, @Query() query: HistoryQueryDto) { return this.listHistory.execute({ actor, batchId: routeId(id), entryId: routeId(entryId), page: query.page, limit: query.limit }); }
  @Get(':historyId') @Header('Cache-Control', 'no-store') get(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string, @Param('entryId') entryId: string, @Param('historyId') historyId: string) { return this.getHistory.execute({ actor, batchId: routeId(id), entryId: routeId(entryId), historyId: routeId(historyId) }); }
}

@Controller('trace')
@Public()
export class PublicTraceabilityController {
  constructor(@Inject(TRACEABILITY_USE_CASES.GET_PUBLIC_TRACE) private readonly getTrace: GetPublicTraceUseCase) {}
  @Get(':qrToken') get(@Param('qrToken') qrToken: string, @Query() query: PublicTraceQueryDto) { return this.getTrace.execute({ qrToken, page: query.page, limit: query.limit }); }
}
