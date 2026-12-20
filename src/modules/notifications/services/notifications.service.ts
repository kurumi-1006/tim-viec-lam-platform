import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NotificationQueueService } from '../../../infrastructure/queue/notification-queue.service';
import { NotificationsRepository } from '../repositories/notifications.repository';

@Injectable()
export class NotificationService {
  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly queue: NotificationQueueService,
  ) {}

  async notify(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: Prisma.InputJsonValue,
    idempotencyKey?: string,
  ) {
    const { notification, outboxId } = await this.notifications.persist(
      userId,
      type,
      title,
      body,
      data,
      idempotencyKey,
    );
    if (outboxId) void this.queue.enqueue(outboxId);
    return notification;
  }

  list(userId: string, hideFreelance = false) {
    return this.notifications.listForUser(userId, hideFreelance);
  }

  async markRead(userId: string, notificationId: string) {
    const result = await this.notifications.markRead(userId, notificationId);
    if (!result.count) throw new NotFoundException();
    return { read: true };
  }
}
