import { Global, Module } from '@nestjs/common';
import { NotificationQueueService } from '../../infrastructure/queue/notification-queue.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { NotificationService } from './services/notifications.service';
import { NotificationsRepository } from './repositories/notifications.repository';
import { NotificationsController } from './controllers/notifications.controller';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [
    MailService,
    NotificationQueueService,
    NotificationService,
    NotificationsRepository,
  ],
  exports: [MailService, NotificationQueueService, NotificationService],
})
export class NotificationsModule {}
