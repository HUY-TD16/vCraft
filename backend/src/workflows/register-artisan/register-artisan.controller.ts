import { Body, Controller, Header, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Roles, SessionLevels } from '../../common/security/decorators/access-policy';
import { CurrentActor } from '../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../../common/application/types/contract-types';
import { CreateArtisanAccountDto } from '../../modules/identity/adapters/http/dtos/create-artisan-account.dto';
import { RegisterArtisanWorkflow } from './register-artisan.workflow';

@Controller('admin/accounts')
@Roles('admin')
@SessionLevels('normal')
export class RegisterArtisanController {
  constructor(private readonly registerArtisanWorkflow: RegisterArtisanWorkflow) {}

  @Post('artisan')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async createArtisan(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreateArtisanAccountDto,
  ) {
    return this.registerArtisanWorkflow.execute(actor, dto);
  }
}
