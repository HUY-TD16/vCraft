import {
  Controller,
  Body,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Public, Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor, TrustedActor } from '../../../../../common/application/types/contract-types';
import { APP_CONFIG, type AppConfig } from '../../../../../common/config/app-config';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import {
  ApiDataResponse,
  ApiImageResponse,
  ApiProblemResponses,
  ApiZodBody,
  ApiZodParameters,
} from '../../../../../common/http/swagger/api-contract.decorators';
import { IDENTITY_CONTRACT, type IIdentityContract } from '../../../../identity/public/contracts/identity.contract';
import { isImageContextType } from '../../../domain/value-objects/image-context';
import { parseImageVariant } from '../../../domain/value-objects/image-variant';
import type { ImageContextType } from '../../../domain/value-objects/image-context';
import { IMAGE_LIMITS } from '../../../domain/value-objects/image-limits';
import { CREATE_UPLOAD_SCOPE_USE_CASE, GET_IMAGE_USE_CASE, UPLOAD_IMAGE_USE_CASE } from '../../../application/media-application.providers';
import type { GetImageUseCase } from '../../../application/use-cases/images/get-image.use-case';
import type { ImageSource } from '../../../application/dtos/media-use-case.dtos';
import type { CreateUploadScopeUseCase } from '../../../application/use-cases/uploads/create-upload-scope.use-case';
import type { UploadImageUseCase } from '../../../application/use-cases/uploads/upload-image.use-case';
import { MediaUploadRateLimitGuard } from '../media-upload-rate-limit.guard';
import {
  IMAGE_STORAGE,
  StorageObjectNotFoundError,
  type ImageStorage,
} from '../../../application/ports/image-storage.port';
import {
  CreateUploadScopeBodyDto,
  CurrentImageParamsDto,
  HistoryImageParamsDto,
  MediaUploadBodyDto,
  PendingImageParamsDto,
  mediaContextTypeSchema,
} from '../dtos/media.dto';
import { toCreatedUploadScopeDto, toUploadedImageDto } from '../mappers/media.mapper';

const positiveIdPattern = '^[1-9][0-9]{0,18}$';
const imageContextEnum = ['workshop_profile', 'certificate', 'product', 'journal_entry'];
const imageVariantEnum = ['thumbnail', 'display'];

const uploadedImageResponseSchema = z.object({
  image_id: z.string(),
  context_type: mediaContextTypeSchema,
  context_id: z.string().nullable(),
  thumbnail_url: z.string(),
  display_url: z.string(),
  unattached_expires_at: z.string(),
});

const createdUploadScopeResponseSchema = z.object({
  initial_workshop_key: z.string(),
  expires_at: z.string(),
});

function requireId(value: string, field: string): string {
  if (!/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new BusinessRuleException('INVALID_INPUT', 'INVALID_INPUT', { field });
  }
  return BigInt(value).toString();
}

@ApiTags('media')
@Controller('media')
@Roles('artisan', 'admin')
@SessionLevels('normal')
export class MediaController {
  constructor(
    @Inject(UPLOAD_IMAGE_USE_CASE) private readonly uploadImage: UploadImageUseCase,
    @Inject(GET_IMAGE_USE_CASE) private readonly getImage: GetImageUseCase,
    @Inject(IMAGE_STORAGE) private readonly storage: ImageStorage,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IIdentityContract,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'NODE_ENV'>,
  ) {}

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(MediaUploadRateLimitGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: IMAGE_LIMITS.maxFileBytes, files: 1, fields: 5, fieldSize: 4096, parts: 6 },
  }))
  @ApiOperation({ summary: 'Tải lên và tối ưu một ảnh (320px/1600px WebP) theo ngữ cảnh' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    schema: {
      type: 'object',
      required: ['file', 'context_type'],
      properties: {
        file: { type: 'string', format: 'binary' },
        context_type: { type: 'string', enum: imageContextEnum },
        context_id: { type: 'string', pattern: positiveIdPattern, nullable: true },
        target_workshop_id: { type: 'string', pattern: positiveIdPattern },
        initial_workshop_key: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiDataResponse(uploadedImageResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'INVALID_IMAGE_FORMAT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'CSRF_INVALID',
    'RESOURCE_NOT_FOUND',
    'STORAGE_QUOTA_EXCEEDED',
    'PAYLOAD_TOO_LARGE',
    'UNSUPPORTED_MEDIA_TYPE',
    'UPLOAD_SCOPE_UNAVAILABLE',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'STORAGE_CAPACITY_LOW',
    'IMAGE_PROCESSING_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async upload(
    @CurrentActor() actor: AuthenticatedActor,
    @UploadedFile() file: { buffer: Uint8Array } | undefined,
    @Body() body: MediaUploadBodyDto,
  ) {
    if (!file?.buffer) throw new BusinessRuleException('INVALID_INPUT', 'INVALID_INPUT', { field: 'file' });
    const contextType = body.context_type;
    if (!isImageContextType(contextType)) {
      throw new BusinessRuleException('INVALID_INPUT', 'INVALID_INPUT', { field: 'context_type' });
    }
    const contextId = body.context_id === undefined || body.context_id === ''
      ? null
      : requireId(String(body.context_id), 'context_id');

    let target: { kind: 'workshop'; workshopId: string } | { kind: 'initial_scope'; initialWorkshopKey: string };
    if (actor.role === 'admin') {
      if (contextType !== 'workshop_profile' || contextId !== null || body.target_workshop_id !== undefined) {
        throw new BusinessRuleException('PERMISSION_DENIED');
      }
      const initialWorkshopKey = body.initial_workshop_key;
      if (typeof initialWorkshopKey !== 'string' || initialWorkshopKey.length === 0) {
        throw new BusinessRuleException('INVALID_INPUT', 'INVALID_INPUT', { field: 'initial_workshop_key' });
      }
      target = { kind: 'initial_scope', initialWorkshopKey };
    } else {
      if (typeof body.target_workshop_id !== 'string' || body.target_workshop_id === '') {
        throw new BusinessRuleException('INVALID_INPUT', 'INVALID_INPUT', { field: 'target_workshop_id' });
      }
      target = { kind: 'workshop', workshopId: requireId(body.target_workshop_id, 'target_workshop_id') };
    }

    const result = await this.uploadImage.execute({
      actor,
      file: file.buffer,
      contextType,
      contextId,
      target,
    });
    return toUploadedImageDto(result);
  }

  @Public()
  @Get('current/:contextType/:contextId/images/:imageId/:variant')
  @ApiOperation({ summary: 'Đọc ảnh hiện hành theo ngữ cảnh và quyền truy cập' })
  @ApiZodParameters(CurrentImageParamsDto, 'path', {
    type: 'object',
    required: ['contextType', 'contextId', 'imageId', 'variant'],
    properties: {
      contextType: { type: 'string', enum: imageContextEnum },
      contextId: { type: 'string', pattern: positiveIdPattern },
      imageId: { type: 'string', pattern: positiveIdPattern },
      variant: { type: 'string', enum: imageVariantEnum },
    },
  })
  @ApiImageResponse()
  @ApiProblemResponses(
    'INVALID_INPUT',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async currentImage(
    @Param() params: CurrentImageParamsDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    if (!isImageContextType(params.contextType)) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    const contextType: ImageContextType = params.contextType;
    const source: ImageSource = {
      kind: 'current',
      contextType,
      contextId: requireId(params.contextId, 'context_id'),
      imageId: requireId(params.imageId, 'image_id'),
    };
    return this.streamImage(source, await this.optionalActor(request), params.variant, response);
  }

  @Get('pending/:imageId/:variant')
  @ApiOperation({ summary: 'Đọc ảnh chờ gắn của chính người tải lên' })
  @ApiZodParameters(PendingImageParamsDto, 'path', {
    type: 'object',
    required: ['imageId', 'variant'],
    properties: {
      imageId: { type: 'string', pattern: positiveIdPattern },
      variant: { type: 'string', enum: imageVariantEnum },
    },
  })
  @ApiImageResponse()
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async pendingImage(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: PendingImageParamsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return this.streamImage(
      { kind: 'pending', imageId: requireId(params.imageId, 'image_id') },
      actor,
      params.variant,
      response,
    );
  }

  @Get('history/:historyId/images/:imageId/:variant')
  @ApiOperation({ summary: 'Đọc ảnh trong lịch sử sửa đổi nhật ký (chỉ Artisan chủ lô và Admin)' })
  @ApiZodParameters(HistoryImageParamsDto, 'path', {
    type: 'object',
    required: ['historyId', 'imageId', 'variant'],
    properties: {
      historyId: { type: 'string', pattern: positiveIdPattern },
      imageId: { type: 'string', pattern: positiveIdPattern },
      variant: { type: 'string', enum: imageVariantEnum },
    },
  })
  @ApiImageResponse()
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async historicalImage(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: HistoryImageParamsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return this.streamImage({
      kind: 'history',
      historyId: requireId(params.historyId, 'history_id'),
      imageId: requireId(params.imageId, 'image_id'),
    }, actor, params.variant, response);
  }

  private async streamImage(
    source: ImageSource,
    actor: TrustedActor | null,
    variantRaw: string,
    response: Response,
  ): Promise<StreamableFile> {
    const variant = parseImageVariant(variantRaw);
    if (variant === null) throw new BusinessRuleException('RESOURCE_NOT_FOUND');
    const target = await this.getImage.execute({ actorOrNull: actor, source, variant });
    let stream;
    try {
      stream = await this.storage.read(target.key);
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) {
        throw new BusinessRuleException('RESOURCE_NOT_FOUND');
      }
      throw error;
    }
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(stream, { type: target.contentType, length: Number(target.sizeBytes) });
  }

  private async optionalActor(request: Request): Promise<TrustedActor | null> {
    const cookieName = this.config.NODE_ENV === 'development' ? 'vcraft-session' : '__Host-vcraft-session';
    const token = request.cookies?.[cookieName];
    if (typeof token !== 'string' || token.length === 0) return null;
    const actor = await this.identity.resolveSession(token);
    return actor?.sessionLevel === 'normal' ? actor : null;
  }
}

@ApiTags('media')
@Controller('admin/workshop-upload-scopes')
@Roles('admin')
@SessionLevels('normal')
export class AdminWorkshopUploadScopesController {
  constructor(@Inject(CREATE_UPLOAD_SCOPE_USE_CASE) private readonly createScope: CreateUploadScopeUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Admin tạo phạm vi upload ảnh hồ sơ khởi tạo cho hộ mới (UC-03)' })
  @ApiZodBody(CreateUploadScopeBodyDto)
  @ApiDataResponse(createdUploadScopeResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'CSRF_INVALID',
    'UPLOAD_SCOPE_LIMIT_EXCEEDED',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async create(@CurrentActor() actor: AuthenticatedActor, @Body() _body: CreateUploadScopeBodyDto) {
    const result = await this.createScope.execute({ actor });
    return toCreatedUploadScopeDto(result);
  }
}
