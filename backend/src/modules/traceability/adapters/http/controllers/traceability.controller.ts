import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Inject, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import { HttpResult } from '../../../../../common/http/interceptors/response-envelope.interceptor';
import {
  ApiDataResponse,
  ApiEmptyResponse,
  ApiProblemResponses,
  ApiZodBody,
  ApiZodParameters,
} from '../../../../../common/http/swagger/api-contract.decorators';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import { Public, Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { TRACEABILITY_USE_CASES } from '../../../application/traceability-application.providers';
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
import {
  AdminBatchQueryDto,
  ArtisanBatchQueryDto,
  BatchIdParamsDto,
  CreateBatchDto,
  HistoryQueryDto,
  JournalEntryParamsDto,
  JournalHistoryParamsDto,
  JournalQueryDto,
  JournalWriteDto,
  PublishBatchDto,
  PublicTraceQueryDto,
  QrTokenParamsDto,
  RenameBatchDto,
} from '../dtos/traceability.dto';
import { TraceabilityHttpMapper } from '../mappers/traceability-http.mapper';

const imageDtoSchema = z.object({
  id: z.string(),
  thumbnail_url: z.string(),
  display_url: z.string(),
});

const actorRefSchema = z.object({
  id: z.string(),
  display_name: z.string().nullable(),
});

const batchResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(['draft', 'published']),
  qr_token: z.string(),
  trace_url: z.string().nullable(),
  published_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

const adminBatchResponseSchema = batchResponseSchema.extend({
  workshop: z.object({ id: z.string(), name: z.string() }),
});

const journalEntryResponseSchema = z.object({
  id: z.string(),
  batch_id: z.string(),
  stage: z.string(),
  performed_at: z.string(),
  notes: z.string().nullable(),
  images: z.array(imageDtoSchema),
  created_at: z.string(),
  updated_at: z.string(),
});

const journalHistoryResponseSchema = z.object({
  id: z.string(),
  journal_entry_id: z.string(),
  prev_stage: z.string(),
  prev_performed_at: z.string(),
  prev_notes: z.string().nullable(),
  images: z.array(imageDtoSchema),
  edited_by: actorRefSchema,
  edited_at: z.string(),
});

const publicTraceResponseSchema = z.object({
  batch_name: z.string(),
  published_at: z.string(),
  updated_at: z.string(),
  workshop: z.object({
    name: z.string(),
    is_profile_available: z.boolean(),
    profile_url: z.string().nullable(),
  }),
  journal_entries: z.array(journalEntryResponseSchema),
  journal_pagination: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    total_records: z.number().int(),
    total_pages: z.number().int(),
  }),
  disclaimer: z.string(),
});

function routeId(value: string): string {
  if (!/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new BusinessRuleException('INVALID_INPUT');
  }
  return BigInt(value).toString();
}

function journalWrite(body: JournalWriteDto) {
  return { stage: body.stage, performed_at: new Date(body.performed_at), notes: body.notes, image_ids: body.image_ids };
}

@ApiTags('traceability')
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

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xem danh sách lô sản xuất của hộ mình' })
  @ApiZodParameters(ArtisanBatchQueryDto, 'query')
  @ApiDataResponse(batchResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async list(@CurrentActor() actor: AuthenticatedActor, @Query() query: ArtisanBatchQueryDto) {
    const result = await this.listBatches.execute({
      actor, status: query.status, search: query.search, page: query.page, limit: query.limit,
    });
    return new HttpResult(result.data, { pagination: result.pagination });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan tạo lô sản xuất nháp mới (UC-10)' })
  @ApiZodBody(CreateBatchDto)
  @ApiDataResponse(batchResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async create(@CurrentActor() actor: AuthenticatedActor, @Body() body: CreateBatchDto) {
    return toBatchDto(await this.createBatch.execute({ actor, name: body.name }));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xem chi tiết lô sản xuất của hộ mình' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiDataResponse(batchResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async get(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto) {
    return this.getBatch.execute({ actor, batchId: routeId(params.id) });
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan đổi tên lô sản xuất còn ở trạng thái nháp' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiZodBody(RenameBatchDto)
  @ApiDataResponse(batchResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RESOURCE_NOT_FOUND', 'INVALID_STATE',
    'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async rename(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto, @Body() body: RenameBatchDto) {
    return toBatchDto(await this.renameBatch.execute({ actor, batchId: routeId(params.id), name: body.name }));
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan công bố lô sản xuất và kích hoạt QR công khai (UC-11)' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiZodBody(PublishBatchDto)
  @ApiDataResponse(batchResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RESOURCE_NOT_FOUND', 'INVALID_STATE',
    'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async publish(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto, @Body() _body: PublishBatchDto) {
    return toBatchDto(await this.publishBatch.execute({ actor, batchId: routeId(params.id) }));
  }

  @Get(':id/journal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xem danh sách mốc nhật ký của lô' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiZodParameters(JournalQueryDto, 'query')
  @ApiDataResponse(journalEntryResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async journal(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto, @Query() query: JournalQueryDto) {
    const result = await this.listEntries.execute({ actor, batchId: routeId(params.id), page: query.page, limit: query.limit });
    return new HttpResult(result.data, { pagination: result.pagination });
  }

  @Post(':id/journal')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan thêm mốc nhật ký sản xuất cho lô (UC-10)' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiZodBody(JournalWriteDto)
  @ApiDataResponse(journalEntryResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RESOURCE_NOT_FOUND', 'IMAGE_CONTEXT_MISMATCH',
    'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async addJournal(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto, @Body() body: JournalWriteDto) {
    const entry = await this.createEntry.execute({ actor, batchId: routeId(params.id), write: journalWrite(body) });
    return this.mapper.toJournalEntryDto(entry, actor);
  }

  @Put(':id/journal/:entryId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan sửa mốc nhật ký (tự lưu lịch sử và ảnh cũ nếu lô đã công bố)' })
  @ApiZodParameters(JournalEntryParamsDto, 'path')
  @ApiZodBody(JournalWriteDto)
  @ApiDataResponse(journalEntryResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RESOURCE_NOT_FOUND', 'IMAGE_CONTEXT_MISMATCH',
    'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async editJournal(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: JournalEntryParamsDto,
    @Body() body: JournalWriteDto,
  ) {
    const entry = await this.editEntry.execute({
      actor, batchId: routeId(params.id), entryId: routeId(params.entryId), write: journalWrite(body),
    });
    return this.mapper.toJournalEntryDto(entry, actor);
  }

  @Delete(':id/journal/:entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xóa mốc nhật ký khi lô còn ở trạng thái nháp' })
  @ApiZodParameters(JournalEntryParamsDto, 'path')
  @ApiEmptyResponse()
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'CSRF_INVALID', 'RESOURCE_NOT_FOUND', 'INVALID_STATE',
    'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async deleteJournal(@CurrentActor() actor: AuthenticatedActor, @Param() params: JournalEntryParamsDto): Promise<void> {
    await this.deleteEntry.execute({ actor, batchId: routeId(params.id), entryId: routeId(params.entryId) });
  }
}

@ApiTags('traceability')
@Controller('admin/batches')
@Roles('admin')
@SessionLevels('normal')
export class AdminTraceabilityController {
  constructor(
    @Inject(TRACEABILITY_USE_CASES.LIST_ADMIN_BATCHES) private readonly listBatches: ListAdminBatchesUseCase,
    @Inject(TRACEABILITY_USE_CASES.GET_ADMIN_BATCH) private readonly getBatch: GetAdminBatchUseCase,
    @Inject(TRACEABILITY_USE_CASES.LIST_BATCH_JOURNAL_ENTRIES) private readonly listEntries: ListBatchJournalEntriesUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Admin xem danh sách lô sản xuất của các hộ (chỉ đọc)' })
  @ApiZodParameters(AdminBatchQueryDto, 'query')
  @ApiDataResponse(adminBatchResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async list(@CurrentActor() actor: AuthenticatedActor, @Query() query: AdminBatchQueryDto) {
    const result = await this.listBatches.execute({
      actor, workshopId: query.workshop_id, status: query.status, search: query.search, page: query.page, limit: query.limit,
    });
    return new HttpResult(result.data, { pagination: result.pagination });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Admin xem chi tiết một lô sản xuất (chỉ đọc)' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiDataResponse(adminBatchResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async get(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto) {
    return this.getBatch.execute({ actor, batchId: routeId(params.id) });
  }

  @Get(':id/journal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Admin xem nhật ký sản xuất của một lô (chỉ đọc)' })
  @ApiZodParameters(BatchIdParamsDto, 'path')
  @ApiZodParameters(JournalQueryDto, 'query')
  @ApiDataResponse(journalEntryResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async journal(@CurrentActor() actor: AuthenticatedActor, @Param() params: BatchIdParamsDto, @Query() query: JournalQueryDto) {
    const result = await this.listEntries.execute({ actor, batchId: routeId(params.id), page: query.page, limit: query.limit });
    return new HttpResult(result.data, { pagination: result.pagination });
  }
}

@ApiTags('traceability')
@Controller('batches/:id/journal/:entryId/history')
@Roles('artisan', 'admin')
@SessionLevels('normal')
export class TraceabilityHistoryController {
  constructor(
    @Inject(TRACEABILITY_USE_CASES.LIST_JOURNAL_HISTORY) private readonly listHistory: ListJournalHistoryUseCase,
    @Inject(TRACEABILITY_USE_CASES.GET_JOURNAL_HISTORY) private readonly getHistory: GetJournalHistoryUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Xem danh sách lịch sử chỉnh sửa mốc nhật ký (UC-13)' })
  @ApiZodParameters(JournalEntryParamsDto, 'path')
  @ApiZodParameters(HistoryQueryDto, 'query')
  @ApiDataResponse(journalHistoryResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async list(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: JournalEntryParamsDto,
    @Query() query: HistoryQueryDto,
  ) {
    const result = await this.listHistory.execute({
      actor, batchId: routeId(params.id), entryId: routeId(params.entryId), page: query.page, limit: query.limit,
    });
    return new HttpResult(result.data, { pagination: result.pagination });
  }

  @Get(':historyId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Xem chi tiết một bản ghi lịch sử chỉnh sửa nhật ký' })
  @ApiZodParameters(JournalHistoryParamsDto, 'path')
  @ApiDataResponse(journalHistoryResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT', 'AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED', 'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'SECURITY_SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR',
  )
  async get(@CurrentActor() actor: AuthenticatedActor, @Param() params: JournalHistoryParamsDto) {
    return this.getHistory.execute({
      actor,
      batchId: routeId(params.id),
      entryId: routeId(params.entryId),
      historyId: routeId(params.historyId),
    });
  }
}

@ApiTags('traceability')
@Controller('trace')
@Public()
export class PublicTraceabilityController {
  constructor(@Inject(TRACEABILITY_USE_CASES.GET_PUBLIC_TRACE) private readonly getTrace: GetPublicTraceUseCase) {}

  @Get(':qrToken')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Trang truy xuất nguồn gốc công khai qua mã QR của lô gốm (UC-12)' })
  @ApiZodParameters(QrTokenParamsDto, 'path')
  @ApiZodParameters(PublicTraceQueryDto, 'query')
  @ApiDataResponse(publicTraceResponseSchema)
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'RATE_LIMIT_EXCEEDED', 'INTERNAL_SERVER_ERROR')
  async get(@Param() params: QrTokenParamsDto, @Query() query: PublicTraceQueryDto) {
    return this.getTrace.execute({ qrToken: params.qrToken, page: query.page, limit: query.limit });
  }
}
