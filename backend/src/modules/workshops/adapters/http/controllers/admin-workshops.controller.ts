import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { NumericIdParamDto } from '../../../../../common/validators/common-schemas';
import { WorkshopService } from '../../../application/services/workshop.service';
import {
  ChangeWorkshopStatusDto,
  ListAdminWorkshopsQueryDto,
  PaginationQueryDto,
} from '../dtos/workshop.dto';

@Controller('admin/workshops')
@Roles('admin')
@SessionLevels('normal')
export class AdminWorkshopsController {
  constructor(private readonly workshopService: WorkshopService) {}

  @Get()
  async listWorkshops(@Query() query: ListAdminWorkshopsQueryDto) {
    return this.workshopService.listAdminWorkshops(query);
  }

  @Get(':id')
  async getWorkshop(@Param() params: NumericIdParamDto) {
    return this.workshopService.getAdminWorkshop(params.id);
  }

  @Get(':id/status-history')
  async getStatusHistory(
    @Param() params: NumericIdParamDto,
    @Query() query: PaginationQueryDto,
  ) {
    return this.workshopService.getWorkshopStatusHistory(params.id, query);
  }

  @Patch(':id/status')
  async changeStatus(
    @Param() params: NumericIdParamDto,
    @Body() dto: ChangeWorkshopStatusDto,
    @CurrentActor() actor: AuthenticatedActor,
  ) {
    return this.workshopService.changeStatusByAdmin(params.id, dto, actor);
  }
}
