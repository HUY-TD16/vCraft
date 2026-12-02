import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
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
  HandoverAllocationByAdminDto,
  handoverAllocationByAdminOperationResponseSchema,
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
@Controller('admin/allocations')
@Roles('admin')
@SessionLevels('normal')
export class AdminAllocationController {
  constructor(
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
    @Inject(TradingIdempotencyService)
    private readonly idempotencyService: TradingIdempotencyService,
  ) {}

  @Post(':id/handover-by-admin')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Admin ghi nhận bàn giao phần việc sản xuất thay cho hộ trong trường hợp ngoại lệ (UC-24, BR-24, BR-26, BR-27)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(HandoverAllocationByAdminDto)
  @ApiDataResponse(allocationDtoResponseSchema, {
    status: 200,
    operation: handoverAllocationByAdminOperationResponseSchema,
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
    'DEADLINE_VIOLATION',
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async handoverAllocationByAdmin(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: HandoverAllocationByAdminDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AllocationDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'handover_allocation_by_admin',
      objectType: 'Allocation',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.fulfillmentService.handoverByAdmin({
          actor,
          allocationId: params.id,
          expectedAllocationVersion: dto.expected_allocation_version,
          reason: dto.reason,
          evidence: dto.evidence,
          actualHandoverAt: dto.actual_handover_at,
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
