import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import { NotificationService } from '../services/notifications.service';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
@ApiTags('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    // The service scopes records by the authenticated user and applies mobile-specific filtering.
    return this.notifications.list(
      user.sub,
      isMobileApiSurface(),
    );
  }

  @Patch(':id/read')
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    // Pass the JWT subject to enforce ownership of the notification being marked read.
    return this.notifications.markRead(user.sub, id);
  }
}
