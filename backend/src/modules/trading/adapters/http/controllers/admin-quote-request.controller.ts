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
import { Roles } from '../../../../../common/security/decorators/access-policy';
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
  buyerRequestDtoResponseSchema,
  buyerRequestSummaryResponseSchema,
  CancelQuoteRequestByAdminDto,
  cancelQuoteRequestByAdminOperationResponseSchema,
  ConfirmDeliveryByAdminDto,
  confirmDeliveryByAdminOperationResponseSchema,
  EntityIdParamDto,
  ListAdminQuoteRequestsQueryDto,
} from '../dtos';
import {
  FulfillmentService,
  QuoteRequestService,
  TradingIdempotencyService,
} from '../../../application/services';
import { IdempotencyKey } from '../decorators/trading-mutation.decorator';
import type {
  AdminRequestDto,
  BuyerRequestSummaryDto,
  TradingCurrentStateDto,
} from '../../../application/dtos/trading-persistence.dtos';

@ApiTags('trading')
@Controller('admin/quote-requests')
@Roles('admin')
export class AdminQuoteRequestController {
  constructor(
    @Inject(QuoteRequestService)
    private readonly quoteRequestService: QuoteRequestService,
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
    @Inject(TradingIdempotencyService)
    private readonly idempotencyService: TradingIdempotencyService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy danh sách yêu cầu báo giá phía Admin (giám sát toàn hệ thống)',
  })
  @ApiZodParameters(ListAdminQuoteRequestsQueryDto)
  @ApiDataResponse(buyerRequestSummaryResponseSchema, { paginated: true })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RATE_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
  )
  async listQuoteRequests(
    @CurrentActor() actor: AuthenticatedActor,
    @Query() query: ListAdminQuoteRequestsQueryDto,
  ): Promise<HttpResult<readonly BuyerRequestSummaryDto[]>> {
    const page = await this.quoteRequestService.listForAdmin({
      actor,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Post(':id/cancel-by-admin')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Admin hủy yêu cầu báo giá sau khi chốt do sự cố bất khả kháng (UC-27, BR-21, BR-22, BR-26, BR-27)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(CancelQuoteRequestByAdminDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, {
    status: 200,
    operation: cancelQuoteRequestByAdminOperationResponseSchema,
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
  async cancelQuoteRequestByAdmin(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: CancelQuoteRequestByAdminDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AdminRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'cancel_request_by_admin',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quoteRequestService.cancelByAdmin({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
          cancelReason: dto.cancel_reason,
          goodsHandlingNote: dto.goods_handling_note,
          tx,
        });
        return {
          result: result.request,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }

  @Post(':id/confirm-delivery-by-admin')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Admin xác nhận nhận đủ hàng thay cho Buyer trong trường hợp ngoại lệ có căn cứ (UC-26, BR-25, BR-26, BR-27)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(ConfirmDeliveryByAdminDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, {
    status: 200,
    operation: confirmDeliveryByAdminOperationResponseSchema,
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
  async confirmDeliveryByAdmin(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: ConfirmDeliveryByAdminDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<AdminRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'confirm_delivery_by_admin',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.fulfillmentService.confirmDeliveryByAdmin({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
          reason: dto.reason,
          evidence: dto.evidence,
          tx,
        });
        return {
          result: result.request,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }
}
