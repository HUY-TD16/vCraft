import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { IdentityService } from '../../../application/services/identity.service';
import { AdminResetPasswordDto } from '../dtos/admin-reset-password.dto';
import { ListAdminAccountsQueryDto } from '../dtos/list-admin-accounts.dto';

@Controller('admin/accounts')
@Roles('admin')
@SessionLevels('normal')
export class AdminAccountsController {
  constructor(private readonly identityService: IdentityService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async listAccounts(
    @CurrentActor() actor: AuthenticatedActor,
    @Query() query: ListAdminAccountsQueryDto,
  ) {
    return this.identityService.listAccounts(actor, query);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async resetPassword(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
    @Req() req?: Request,
  ) {
    const clientIp = req?.ip ?? req?.socket?.remoteAddress;
    return this.identityService.resetPassword(actor, id, dto, clientIp);
  }
}
