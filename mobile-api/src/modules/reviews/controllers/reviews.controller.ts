import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReviewsService } from '../services/reviews.service';
import { ReviewDto } from '../dto/reviews.dto';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller('contracts/:id/reviews')
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('reviews')
class ReviewsController {
  constructor(private service: ReviewsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.list(id, user.sub);
  }

  @Post()
  @ApiOperation({
    summary: 'Review a contract partner after completion',
    description:
      'Both the client and freelancer can review their partner once per completed contract.',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDto,
  ) {
    return this.service.create(user.sub, id, dto);
  }
}

export { ReviewsController };
