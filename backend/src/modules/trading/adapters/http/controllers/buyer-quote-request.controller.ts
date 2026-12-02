import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../../../common/security/decorators/access-policy';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../../../../../common/security/guards/authenticated-request';
import { HttpResult } from '../../../../../common/http/interceptors/response-envelope.interceptor';
import {
  ApiDataResponse,
  ApiEmptyResponse,
  ApiIdempotencyKey,
  ApiProblemResponses,
  ApiZodBody,
  ApiZodParameters,
  schemaFor,
} from '../../../../../common/http/swagger/api-contract.decorators';
import { deferSchemaDecorator } from '../../../../../common/http/swagger/deferred-schema.decorators';
import {
  buyerRequestDtoResponseSchema,
  buyerRequestSummaryResponseSchema,
  CancelQuoteRequestDto,
  cancelQuoteRequestOperationResponseSchema,
  CloseBiddingDto,
  ConfirmDeliveryDto,
  confirmDeliveryOperationResponseSchema,
  CopyQuoteRequestDto,
  CreateDraftQuoteRequestDto,
  DeleteDraftQuoteRequestDto,
  EntityIdParamDto,
  ListBuyerQuoteRequestsQueryDto,
  UpdateDraftQuoteRequestDto,
  UpdateRecipientContactDto,
} from '../dtos';
import {
  FulfillmentService,
  QuoteRequestService,
  TradingIdempotencyService,
} from '../../../application/services';
import { IdempotencyKey } from '../decorators/trading-mutation.decorator';
import type {
  BuyerRequestDto,
  BuyerRequestSummaryDto,
  TradingCurrentStateDto,
} from '../../../application/dtos/trading-persistence.dtos';

const ApiOptionalZodBody = (dto: { schema: Parameters<typeof schemaFor>[0] }) =>
  deferSchemaDecorator(() =>
    ApiBody({ required: false, schema: schemaFor(dto.schema, 'input') }),
  );

@ApiTags('trading')
@Controller('buyer/quote-requests')
@Roles('buyer')
export class BuyerQuoteRequestController {
  constructor(
    @Inject(QuoteRequestService)
    private readonly quoteRequestService: QuoteRequestService,
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
    @Inject(TradingIdempotencyService)
    private readonly idempotencyService: TradingIdempotencyService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Buyer tạo mới yêu cầu báo giá ở trạng thái nháp (UC-14)' })
  @ApiZodBody(CreateDraftQuoteRequestDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async createDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreateDraftQuoteRequestDto,
  ): Promise<BuyerRequestDto> {
    return this.quoteRequestService.createDraft({ actor, draft: dto });
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Buyer cập nhật nội dung yêu cầu báo giá nháp (UC-14)' })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(UpdateDraftQuoteRequestDto)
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
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async updateDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: UpdateDraftQuoteRequestDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const { expected_request_version, ...draft } = dto;
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'update_draft',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quoteRequestService.updateDraft({
          actor,
          requestId: params.id,
          expectedRequestVersion: expected_request_version,
          draft,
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

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Buyer xóa yêu cầu báo giá nháp chưa gửi (UC-14)' })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiOptionalZodBody(DeleteDraftQuoteRequestDto)
  @ApiEmptyResponse()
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
  async deleteDraft(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: DeleteDraftQuoteRequestDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<undefined, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'delete_draft',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto ?? {},
      execute: async (tx) => {
        await this.quoteRequestService.deleteDraft({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto?.expected_request_version,
          tx,
        });
        return {
          result: undefined,
          currentState: {
            request: {
              id: params.id,
              status: 'draft_request',
              version: 0,
              cancelled_at: null,
            },
          },
        };
      },
    });

    return new HttpResult(undefined, { operation: exec.operation });
  }

  @Post(':id/copy')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Buyer sao chép một yêu cầu báo giá thành bản nháp mới (UC-14, BR-11)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiOptionalZodBody(CopyQuoteRequestDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, { status: 201 })
  @ApiProblemResponses(
    'INVALID_INPUT',
    'AUTHENTICATION_REQUIRED',
    'SESSION_EXPIRED',
    'PERMISSION_DENIED',
    'TEMP_PASSWORD_RESTRICTED',
    'RESOURCE_NOT_FOUND',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async copyQuoteRequest(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() _dto: CopyQuoteRequestDto,
  ): Promise<BuyerRequestDto> {
    return this.quoteRequestService.copyQuoteRequest({
      actor,
      requestId: params.id,
    });
  }

  @Patch(':id/contact')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Buyer cập nhật thông tin người nhận liên hệ sau khi gửi yêu cầu (BR-11)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(UpdateRecipientContactDto)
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
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async updateContact(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: UpdateRecipientContactDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'edit_contact',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quoteRequestService.updateRecipientContact({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
          recipientName: dto.recipient_name,
          recipientPhone: dto.recipient_phone,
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

  @Post(':id/close-bidding')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Buyer đóng sớm cửa sổ nhận báo giá trước hạn (UC-18, BR-14)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(CloseBiddingDto)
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
    'INVALID_STATE',
    'BIDDING_CLOSED',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async closeBidding(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: CloseBiddingDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'close_bidding',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quoteRequestService.closeBidding({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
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

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Lấy danh sách yêu cầu báo giá của Buyer' })
  @ApiZodParameters(ListBuyerQuoteRequestsQueryDto)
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
    @Query() query: ListBuyerQuoteRequestsQueryDto,
  ): Promise<HttpResult<readonly BuyerRequestSummaryDto[]>> {
    const page = await this.quoteRequestService.listForBuyer({
      actor,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Post(':id/confirm-delivery')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Buyer xác nhận đã nhận đủ toàn bộ hàng của yêu cầu (UC-25, BR-25, BR-26, BR-27)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(ConfirmDeliveryDto)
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
    'INVALID_STATE',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async confirmDelivery(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: ConfirmDeliveryDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'confirm_delivery',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.fulfillmentService.confirmDeliveryByBuyer({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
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

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Buyer hủy yêu cầu báo giá trước khi chốt (UC-27, BR-21, BR-22, BR-26, BR-27)',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(CancelQuoteRequestDto)
  @ApiDataResponse(buyerRequestDtoResponseSchema, {
    status: 200,
    operation: cancelQuoteRequestOperationResponseSchema,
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
  async cancelQuoteRequest(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: CancelQuoteRequestDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<BuyerRequestDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'cancel_request',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quoteRequestService.cancelByBuyer({
          actor,
          requestId: params.id,
          expectedRequestVersion: dto.expected_request_version,
          cancelReason: dto.cancel_reason,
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
