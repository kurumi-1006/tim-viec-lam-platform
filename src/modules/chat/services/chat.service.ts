import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatRepository } from '../repositories/chat.repository';
import { NotificationService } from '../../notifications/services/notifications.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly repository: ChatRepository,
    private readonly notifications: NotificationService,
  ) {}

  list(userId: string, page = 1, limit = 20) {
    return this.repository.listForUser(userId, page, Math.min(limit, 100));
  }

  async getConversation(userId: string, conversationId: string) {
    const conversation = await this.repository.findConversation(conversationId);
    if (!conversation) throw new NotFoundException();
    if (
      ![conversation.clientUserId, conversation.freelancerUserId].includes(
        userId,
      )
    )
      throw new ForbiddenException();
    return conversation;
  }

  async messages(userId: string, conversationId: string, page = 1, limit = 50) {
    await this.getConversation(userId, conversationId);
    return this.repository.listMessages(
      conversationId,
      page,
      Math.min(limit, 100),
    );
  }

  async send(
    userId: string,
    conversationId: string,
    rawBody: string,
    idempotencyKey?: string,
  ) {
    const conversation = await this.getConversation(userId, conversationId);
    const body = rawBody.trim();
    const { message, created } = await this.repository.createMessage(
      conversationId,
      userId,
      body,
      idempotencyKey,
    );
    const recipientId =
      conversation.clientUserId === userId
        ? conversation.freelancerUserId
        : conversation.clientUserId;
    await this.notifications.notify(
      recipientId,
      'NEW_MESSAGE',
      'New message',
      body.slice(0, 120),
      { conversationId, messageId: message.id },
      `chat-message:${message.id}`,
    );
    return { conversation, message, created };
  }
}
