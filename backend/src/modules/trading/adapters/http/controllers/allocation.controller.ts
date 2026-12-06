import { Controller, Get, Header, Inject, Param, Query } from '@nestjs/common';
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
  ApiProblemResponses,
  ApiZodParameters,
} from '../../../../../common/http/swagger/api-contract.decorators';
import {
  allocationBatchDtoResponseSchema,
  allocationDetailDtoResponseSchema,
  allocationEventDtoResponseSchema,
  EntityIdParamDto,
  GetAllocationBatchesQueryDto,
  GetAllocationHistoryQueryDto,
} from '../dtos';
import { FulfillmentService } from '../../../application/services';
import type {
  AllocationBatchDto,
  AllocationDetailDto,
  AllocationEventDto,
} from '../../../application/dtos/trading-persistence.dtos';

@ApiTags('trading')
@Controller('allocations')
@Roles('buyer', 'artisan', 'admin')
@SessionLevels('normal')
export class AllocationController {
  constructor(
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
  ) {}

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy chi tiết phần việc sản xuất cụ thể (UC-23, BR-04); mở khóa thông tin liên hệ và địa chỉ giao hàng cho hộ sở hữu phần việc',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiDataResponse(allocationDetailDtoResponseSchema)
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
  )
  async getAllocationById(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
  ): Promise<AllocationDetailDto> {
    return this.fulfillmentService.getAllocationById({
      actor,
      id: params.id,
    });
  }

  @Get(':id/history')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy lịch sử tiến độ và chuyển trạng thái phần việc sản xuất (UC-23, BR-26)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(GetAllocationHistoryQueryDto)
  @ApiDataResponse(allocationEventDtoResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
  )
  async getAllocationHistory(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: GetAllocationHistoryQueryDto,
  ): Promise<HttpResult<readonly AllocationEventDto[]>> {
    const page = await this.fulfillmentService.getAllocationHistory({
      actor,
      id: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/batches')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy danh sách lô sản xuất (Batch) và số lượng đã liên kết vào phần việc phục vụ truy xuất nguồn gốc (UC-23, BR-24)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(GetAllocationBatchesQueryDto)
  @ApiDataResponse(allocationBatchDtoResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'RATE_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
  )
  async getAllocationBatches(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: GetAllocationBatchesQueryDto,
  ): Promise<HttpResult<readonly AllocationBatchDto[]>> {
    const page = await this.fulfillmentService.getAllocationBatches({
      actor,
      id: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }
}
