import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../../../../../common/security/decorators/access-policy';
import { NumericIdParamDto } from '../../../../../common/validators/common-schemas';
import { CommunityService } from '../../../application/services/community.service';
import { ListPublicNewsQueryDto } from '../dtos/news.dto';

@Controller('news')
@Public()
export class PublicNewsController {
  constructor(private readonly communityService: CommunityService) {}

  @Get()
  async listNews(@Query() query: ListPublicNewsQueryDto) {
    return this.communityService.listPublicNews(query);
  }

  @Get(':id')
  async getNewsDetail(@Param() params: NumericIdParamDto) {
    return this.communityService.getPublicNewsDetail(params.id);
  }
}
