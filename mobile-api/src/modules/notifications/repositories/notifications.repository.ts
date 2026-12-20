import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class NotificationsRepository {
  constructor(private readonly db: PrismaService) {}

  async persist(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: Prisma.InputJsonValue,
    idempotencyKey?: string,
  ) {
    try {
      return await this.db.$transaction(async (tx) => {
        const notification = await tx.notification.create({
          data: { userId, type, title, body, data, idempotencyKey },
        });
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { email: true, emailVerifiedAt: true },
        });
        if (!user?.emailVerifiedAt) return { notification };

        const delivery = await tx.notificationOutbox.create({
          data: {
            notificationId: notification.id,
            recipientEmail: user.email,
            subject: title,
            body,
          },
          select: { id: true },
        });
        return { notification, outboxId: delivery.id };
      });
    } catch (error) {
      if (!idempotencyKey || (error as { code?: string }).code !== 'P2002')
        throw error;
      const existing = await this.db.notification.findUnique({
        where: { idempotencyKey },
        include: { delivery: { select: { id: true } } },
      });
      if (!existing) throw error;
      const { delivery, ...notification } = existing;
      return {
        notification,
        ...(delivery ? { outboxId: delivery.id } : {}),
      };
    }
  }

  listForUser(userId: string, hideFreelance = false) {
    return this.db.notification.findMany({
      where: {
        userId,
        ...(hideFreelance
          ? {
              type: {
                notIn: [
                  'NEW_MESSAGE',
                  'NEW_REVIEW',
                  'NEW_PROPOSAL',
                  'PROPOSAL_COUNTER_OFFER',
                  'PROPOSAL_ACCEPTED',
                  'CONTRACT_CREATED',
                  'MILESTONE_SUBMITTED',
                  'MILESTONE_FUNDED',
                  'MILESTONE_REFUNDED',
                  'MILESTONE_RELEASED',
                  'TIME_ENTRY_SUBMITTED',
                  'TIME_ENTRY_PAID',
                  'TIME_ENTRY_REJECTED',
                  'CONTRACT_COMPLETED',
                  'CONTRACT_CANCELLATION_REQUESTED',
                  'CONTRACT_CANCELLED',
                  'CONTRACT_CANCELLATION_REJECTED',
                  'PROPOSAL_SHORTLISTED',
                  'PROPOSAL_REJECTED',
                  'PROPOSAL_WITHDRAWN',
                  'PROPOSAL_PENDING',
                ],
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      omit: { idempotencyKey: true },
    });
  }

  markRead(userId: string, id: string) {
    return this.db.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
  }
}
