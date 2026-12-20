import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Body,
  Post,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ChatService } from '../services/chat.service';
import { ChatQueryDto, SendMessageDto } from '../dto/chat.dto';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';

@Controller('conversations')
@UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
@ApiBearerAuth()
@ApiTags('conversations')
class ChatController {
  constructor(private readonly chat: ChatService) {}
  @Get() list(@CurrentUser() user: AuthUser, @Query() query: ChatQueryDto) {
    return this.chat.list(user.sub, query.page, query.limit);
  }
  @Get(':id/messages') async messages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ChatQueryDto,
  ) {
    return this.chat.messages(user.sub, id, query.page, query.limit);
  }
  @Post(':id/messages') async send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat
      .send(user.sub, id, dto.body, dto.idempotencyKey)
      .then(({ message }) => message);
  }
}

export { ChatController };
