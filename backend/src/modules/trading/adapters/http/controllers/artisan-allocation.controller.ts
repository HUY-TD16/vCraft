import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  Roles,
  SessionLevels,
} from '../../../../../common/security/decorators/access-policy';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../../../../../common/security/guards/authenticated-request';
import { HttpResult } from '../../../../../common/http/interceptors/response-envelope.interceptor';
import {
  ApiDataResponse,
  ApiIdempotencyKey,
  ApiProblemResponses,
  ApiZodBody,
  ApiZodParameters,
} from '../../../../../common/http/swagger/api-contract.decorators';
import {
  allocationDtoResponseSchema,
  EntityIdParamDto,
  HandoverAllocationDto,
  handoverAllocationOperationResponseSchema,
  ListArtisanAllocationsQueryDto,
  StartAllocationDto,
  startAllocationOperationResponseSchema,
} from '../dtos';
import { IdempotencyKey } from '../decorators/trading-mutation.decorator';
import {
  FulfillmentService,
  TradingIdempotencyService,
} from '../../../application/services';
import type {
  AllocationDto,
  TradingCurrentStateDto,
} from '../../../application/dtos/trading-persistence.dtos';

@ApiTags('trading')
@Controller('artisan/allocations')
@Roles('artisan')
@SessionLevels('normal')
export class ArtisanAllocationController {
  constructor(
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
    @Inject(TradingIdempotencyService)
    private readonly idempotencyService: TradingIdempotencyService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy danh sách các phần việc sản xuất trúng thầu của xưởng nghệ nhân (UC-23)',
  })
  @ApiZodParameters(ListArtisanAllocationsQueryDto)
  @ApiDataResponse(allocationDtoResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RATE_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
  )
  async listAllocations(
    @CurrentActor() actor: AuthenticatedActor,
    @Query() query: ListArtisanAllocationsQueryDto,
  ): Promise<HttpResult<readonly AllocationDto[]>> {
    const page = await this.fulfillmentService.listArtisanAllocations({
      actor,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Nghệ nhân xác nhận bắt đầu sản xuất phần việc (UC-23, BR-24)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(StartAllocationDto)
  @ApiDataResponse(allocationDtoResponseSchema, {
    status: 200,
    operation: startAllocationOperationResponseSchema,
  })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'CONCURRENCY_CONFLICT',
    'IDEMPOTENCY_CONFLICT',
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async startAllocation(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: StartAllocationDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AllocationDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'start_production',
      objectType: 'Allocation',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.fulfillmentService.startProduction({
          actor,
          allocationId: params.id,
          expectedAllocationVersion: dto.expected_allocation_version,
          tx,
        });
        return {
          result: result.allocation,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }

  @Post(':id/handover')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Nghệ nhân ghi nhận bàn giao phần việc sản xuất hoàn thành (UC-24, BR-24)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(HandoverAllocationDto)
  @ApiDataResponse(allocationDtoResponseSchema, {
    status: 200,
    operation: handoverAllocationOperationResponseSchema,
  })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'CONCURRENCY_CONFLICT',
    'IDEMPOTENCY_CONFLICT',
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async handoverAllocation(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: HandoverAllocationDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AllocationDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'handover_allocation',
      objectType: 'Allocation',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.fulfillmentService.handoverByArtisan({
          actor,
          allocationId: params.id,
          expectedAllocationVersion: dto.expected_allocation_version,
          deliveryNote: dto.delivery_note,
          tx,
        });
        return {
          result: result.allocation,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }
}
