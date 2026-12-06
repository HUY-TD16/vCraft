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
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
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
  declineOperationResponseSchema,
  DeclineQuoteRequestDto,
  EntityIdParamDto,
  invitedRequestDtoResponseSchema,
  ListArtisanQuoteRequestsQueryDto,
  quoteMutationDtoResponseSchema,
  recipientDtoResponseSchema,
  SubmitQuoteDto,
  submitQuoteOperationResponseSchema,
  WithdrawQuoteDto,
  withdrawQuoteOperationResponseSchema,
} from '../dtos';
import {
  QuotationService,
  QuoteRequestService,
  TradingIdempotencyService,
} from '../../../application/services';
import { IdempotencyKey } from '../decorators/trading-mutation.decorator';
import type {
  InvitedRequestDto,
  QuoteMutationDto,
  RecipientDto,
  TradingCurrentStateDto,
} from '../../../application/dtos/trading-persistence.dtos';

@ApiTags('trading')
@Controller('artisan/quote-requests')
@Roles('artisan')
export class ArtisanQuoteRequestController {
  constructor(
    @Inject(QuoteRequestService)
    private readonly quoteRequestService: QuoteRequestService,
    @Inject(QuotationService)
    private readonly quotationService: QuotationService,
    @Inject(TradingIdempotencyService)
    private readonly idempotencyService: TradingIdempotencyService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy danh sách các yêu cầu báo giá được mời của Artisan',
  })
  @ApiZodParameters(ListArtisanQuoteRequestsQueryDto)
  @ApiDataResponse(invitedRequestDtoResponseSchema, { paginated: true })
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
    @Query() query: ListArtisanQuoteRequestsQueryDto,
  ): Promise<HttpResult<readonly InvitedRequestDto[]>> {
    const page = await this.quoteRequestService.listForArtisan({
      actor,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Post(':id/decline')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Nghệ nhân từ chối tham gia chào giá cho yêu cầu được mời',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(DeclineQuoteRequestDto)
  @ApiDataResponse(recipientDtoResponseSchema, {
    status: 200,
    operation: declineOperationResponseSchema,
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
  async declineQuoteRequest(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: DeclineQuoteRequestDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<RecipientDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'decline',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quotationService.declineRequest({
          actor,
          requestId: params.id,
          expectedRecipientVersion: dto.expected_recipient_version,
          declineReason: dto.decline_reason,
          tx,
        });
        return {
          result: result.recipient,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }

  @Post(':id/quote')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Nghệ nhân gửi, sửa hoặc gửi lại báo giá cho yêu cầu được mời',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(SubmitQuoteDto)
  @ApiDataResponse(quoteMutationDtoResponseSchema, {
    status: 201,
    operation: submitQuoteOperationResponseSchema,
  })
  @ApiDataResponse(quoteMutationDtoResponseSchema, {
    status: 200,
    operation: submitQuoteOperationResponseSchema,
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
    'WORKSHOP_SUSPENDED',
    'DEADLINE_VIOLATION',
    'INVALID_STATE',
    'BIDDING_CLOSED',
    'CSRF_INVALID',
    'RATE_LIMIT_EXCEEDED',
    'SECURITY_SERVICE_UNAVAILABLE',
    'INTERNAL_SERVER_ERROR',
  )
  async submitQuote(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: SubmitQuoteDto,
    @IdempotencyKey() idempotencyKey: string,
    @Res({ passthrough: true }) res?: Response,
  ): Promise<HttpResult<QuoteMutationDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'submit_quote',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quotationService.submitQuote({
          actor,
          requestId: params.id,
          expectedRecipientVersion: dto.expected_recipient_version,
          expectedQuoteVersion: dto.expected_quote_version,
          unitPrice: dto.unit_price,
          maxQuantity: dto.max_quantity,
          bidAcceptDeadline: dto.bid_accept_deadline,
          committedDeliveryAt: dto.committed_delivery_at,
          tx,
        });
        return {
          result: result.result,
          currentState: result.currentState,
        };
      },
    });

    if (res && !res.headersSent) {
      res.status(
        dto.expected_quote_version === null
          ? HttpStatus.CREATED
          : HttpStatus.OK,
      );
    }

    return new HttpResult(exec.data, { operation: exec.operation });
  }

  @Post(':id/quote/withdraw')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Nghệ nhân rút báo giá đã gửi khi yêu cầu chưa chốt và chưa hủy',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiIdempotencyKey()
  @ApiZodBody(WithdrawQuoteDto)
  @ApiDataResponse(quoteMutationDtoResponseSchema, {
    status: 200,
    operation: withdrawQuoteOperationResponseSchema,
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
  async withdrawQuote(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Body() dto: WithdrawQuoteDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<HttpResult<QuoteMutationDto, TradingCurrentStateDto>> {
    const exec = await this.idempotencyService.executeHttpMutation({
      actor,
      idempotencyKey,
      action: 'withdraw_quote',
      objectType: 'QuoteRequest',
      objectId: params.id,
      payload: dto,
      execute: async (tx) => {
        const result = await this.quotationService.withdrawQuote({
          actor,
          requestId: params.id,
          expectedRecipientVersion: dto.expected_recipient_version,
          expectedQuoteVersion: dto.expected_quote_version,
          withdrawReason: dto.withdraw_reason,
          tx,
        });
        return {
          result: result.result,
          currentState: result.currentState,
        };
      },
    });

    return new HttpResult(exec.data, { operation: exec.operation });
  }
}
