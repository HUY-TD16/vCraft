import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  Roles,
  SessionLevels,
} from '../common/security/decorators/access-policy';
import { CurrentActor } from '../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../common/security/guards/authenticated-request';
import { HttpResult } from '../common/http/interceptors/response-envelope.interceptor';
import {
  ApiDataResponse,
  ApiIdempotencyKey,
  ApiProblemResponses,
  ApiZodBody,
  ApiZodParameters,
} from '../common/http/swagger/api-contract.decorators';
import {
  AcceptQuoteDto,
  acceptanceDtoResponseSchema,
  acceptQuoteOperationResponseSchema,
  allocationDtoResponseSchema,
  buyerRequestDtoResponseSchema,
  confirmDeliveryOperationResponseSchema,
  EntityIdParamDto,
  IdempotencyKey,
  LinkAllocationBatchesDto,
  linkAllocationBatchesOperationResponseSchema,
  SendQuoteRequestDto,
} from '../modules/trading/adapters/http';
import type {
  AcceptanceCurrentStateDto,
  AcceptanceDto,
  AllocationDto,
  BuyerRequestDto,
  TradingCurrentStateDto,
} from '../modules/trading/public';
import { AcceptQuotationWorkflow } from './accept-quotation/accept-quotation.workflow';
import { LinkBatchesWorkflow } from './link-batches/link-batches.workflow';
import { SendRequestWorkflow } from './send-request/send-request.workflow';

@ApiTags('trading')
@Controller('buyer/quote-requests')
@Roles('buyer')
export class BuyerTradingWorkflowController {
  constructor(
    @Inject(SendRequestWorkflow)
    private readonly sendRequestWorkflow: SendRequestWorkflow,
    @Inject(AcceptQuotationWorkflow)
    private readonly acceptQuotationWorkflow: AcceptQuotationWorkflow,
  ) {}

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Buyer gửi yêu cầu báo giá nháp tới các hộ sản xuất đủ điều kiện (UC-15, BR-12, BR-13)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(SendQuoteRequestDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, {
    status: 200,
    operation: confirmDeliveryOperationResponseSchema,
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
    'NO_ELIGIBLE_WORKSHOP',
    'WORKSHOP_SUSPENDED',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async sendQuoteRequest(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: SendQuoteRequestDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const res = await this.sendRequestWorkflow.execute({
      actor,
      requestId: params.id,
      expectedRequestVersion: dto.expected_request_version,
      idempotencyKey,
      idempotencyPayload: dto,
    });
    return new HttpResult(res.request, {
      ...(res.operation ? { operation: res.operation } : {}),
    });
  }

  @Post(':id/accept-quote')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Buyer chấp nhận trực tiếp một báo giá đủ 100% số lượng (UC-19, BR-16, BR-20)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(AcceptQuoteDto)
  @ApiDataResponse(acceptanceDtoResponseSchema, {
    status: 200,
    operation: acceptQuoteOperationResponseSchema,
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
    'QUOTE_EXPIRED',
    'WORKSHOP_SUSPENDED',
    'DEADLINE_VIOLATION',
    'INVALID_STATE',
    'INSUFFICIENT_CAPACITY',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async acceptQuote(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: AcceptQuoteDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AcceptanceDto, AcceptanceCurrentStateDto>> {
    const res = await this.acceptQuotationWorkflow.execute({
      actor,
      requestId: params.id,
      quoteId: dto.quote_id,
      expectedRequestVersion: dto.expected_request_version,
      expectedQuoteVersion: dto.expected_quote_version,
      idempotencyKey,
    });
    return new HttpResult(res.data, {
      ...(res.operation ? { operation: res.operation } : {}),
    });
  }
}

@ApiTags('trading')
@Controller('artisan/allocations')
@Roles('artisan')
@SessionLevels('normal')
export class ArtisanTradingWorkflowController {
  constructor(
    @Inject(LinkBatchesWorkflow)
    private readonly linkBatchesWorkflow: LinkBatchesWorkflow,
  ) {}

  @Put(':id/batches')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Nghệ nhân liên kết các lô gốm truy xuất nguồn gốc vào phần việc sản xuất (UC-23, BR-24)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(LinkAllocationBatchesDto)
  @ApiDataResponse(allocationDtoResponseSchema, {
    status: 200,
    operation: linkAllocationBatchesOperationResponseSchema,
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
  async linkBatches(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: LinkAllocationBatchesDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AllocationDto, TradingCurrentStateDto>> {
    const res = await this.linkBatchesWorkflow.execute({
      actor,
      allocationId: params.id,
      expectedAllocationVersion: dto.expected_allocation_version,
      links: dto.links,
      idempotencyKey,
      idempotencyPayload: dto,
    });
    return new HttpResult(res.allocation, {
      ...(res.operation ? { operation: res.operation } : {}),
    });
  }
}
