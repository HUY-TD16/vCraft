import { Controller, Get, Header, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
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
  FulfillmentService,
  QuotationService,
  QuoteRequestService,
} from '../../../application/services';
import {
  allocationDtoResponseSchema,
  buyerRequestDtoResponseSchema,
  contactEventDtoResponseSchema,
  EntityIdParamDto,
  GetQuoteRequestContactHistoryQueryDto,
  GetQuoteRequestHistoryQueryDto,
  GetRecipientResponseHistoryQueryDto,
  invitedRequestDtoResponseSchema,
  ListQuoteRequestAllocationsQueryDto,
  ListQuoteRequestQuotesQueryDto,
  ListQuoteRequestRecipientsQueryDto,
  quoteDtoResponseSchema,
  recipientDtoResponseSchema,
  recipientEventDtoResponseSchema,
  RecipientParamDto,
  requestEventDtoResponseSchema,
} from '../dtos';
import type {
  AdminRequestDto,
  AllocationDto,
  BuyerRequestDto,
  ContactEventDto,
  InvitedRequestDto,
  QuoteDto,
  RecipientDto,
  RecipientEventDto,
  RequestEventDto,
} from '../../../application/dtos/trading-persistence.dtos';

@ApiTags('trading')
@Controller('quote-requests')
@Roles('buyer', 'artisan', 'admin')
export class QuoteRequestController {
  constructor(
    @Inject(QuoteRequestService)
    private readonly quoteRequestService: QuoteRequestService,
    @Inject(QuotationService)
    private readonly quotationService: QuotationService,
    @Inject(FulfillmentService)
    private readonly fulfillmentService: FulfillmentService,
  ) {}

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Lấy chi tiết yêu cầu báo giá theo vai trò' })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiDataResponse(
    z.union([buyerRequestDtoResponseSchema, invitedRequestDtoResponseSchema]),
  )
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
  async getQuoteRequestById(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
  ): Promise<BuyerRequestDto | AdminRequestDto | InvitedRequestDto> {
    return this.quoteRequestService.getById({ actor, id: params.id });
  }

  @Get(':id/recipients')
  @Roles('buyer', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy danh sách hộ nhận yêu cầu báo giá và trạng thái phản hồi',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(ListQuoteRequestRecipientsQueryDto)
  @ApiDataResponse(recipientDtoResponseSchema, { paginated: true })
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
  async getRecipients(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: ListQuoteRequestRecipientsQueryDto,
  ): Promise<HttpResult<readonly RecipientDto[]>> {
    const page = await this.quoteRequestService.listRecipients({
      actor,
      requestId: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/contact-history')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy lịch sử sửa thông tin liên hệ nhận hàng của yêu cầu báo giá',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(GetQuoteRequestContactHistoryQueryDto)
  @ApiDataResponse(contactEventDtoResponseSchema, { paginated: true })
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
  async getContactHistory(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: GetQuoteRequestContactHistoryQueryDto,
  ): Promise<HttpResult<readonly ContactEventDto[]>> {
    const page = await this.quoteRequestService.getContactHistory({
      actor,
      requestId: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/history')
  @Roles('buyer', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy lịch sử chuyển trạng thái yêu cầu báo giá',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(GetQuoteRequestHistoryQueryDto)
  @ApiDataResponse(requestEventDtoResponseSchema, { paginated: true })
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
  async getHistory(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: GetQuoteRequestHistoryQueryDto,
  ): Promise<HttpResult<readonly RequestEventDto[]>> {
    const page = await this.quoteRequestService.getStatusHistory({
      actor,
      requestId: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/quotes')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Lấy danh sách báo giá của yêu cầu báo giá theo vai trò',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(ListQuoteRequestQuotesQueryDto)
  @ApiDataResponse(quoteDtoResponseSchema, { paginated: true })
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
  async getQuotes(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: ListQuoteRequestQuotesQueryDto,
  ): Promise<HttpResult<readonly QuoteDto[]>> {
    const page = await this.quotationService.listQuotes({
      actor,
      requestId: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/allocations')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy danh sách các phần việc sản xuất đã chốt của yêu cầu báo giá theo vai trò',
  })
  @ApiZodParameters(EntityIdParamDto, 'path')
  @ApiZodParameters(ListQuoteRequestAllocationsQueryDto)
  @ApiDataResponse(allocationDtoResponseSchema, { paginated: true })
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
  async getAllocations(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: EntityIdParamDto,
    @Query() query: ListQuoteRequestAllocationsQueryDto,
  ): Promise<HttpResult<readonly AllocationDto[]>> {
    const page = await this.fulfillmentService.listRequestAllocations({
      actor,
      requestId: params.id,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }

  @Get(':id/recipients/:recipientId/history')
  @Roles('buyer', 'artisan', 'admin')
  @SessionLevels('normal')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lấy lịch sử phản hồi và báo giá của một hộ nhận theo yêu cầu báo giá',
  })
  @ApiZodParameters(RecipientParamDto, 'path')
  @ApiZodParameters(GetRecipientResponseHistoryQueryDto)
  @ApiDataResponse(recipientEventDtoResponseSchema, { paginated: true })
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
  async getRecipientHistory(
    @CurrentActor() actor: AuthenticatedActor,
    @Param() params: RecipientParamDto,
    @Query() query: GetRecipientResponseHistoryQueryDto,
  ): Promise<HttpResult<readonly RecipientEventDto[]>> {
    const page = await this.quotationService.getRecipientResponseHistory({
      actor,
      requestId: params.id,
      recipientId: params.recipientId,
      query,
    });
    return new HttpResult(page.data, { pagination: page.pagination });
  }
}
