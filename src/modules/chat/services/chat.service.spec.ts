import { ChatService } from './chat.service';

describe('ChatService message retry behavior', () => {
  const conversationId = 'conversation-1';
  const senderId = 'client-1';
  const idempotencyKey = '00000000-0000-4000-8000-000000000003';
  const conversation = {
    id: conversationId,
    clientUserId: senderId,
    freelancerUserId: 'freelancer-1',
  };
  const message = { id: 'message-1', body: 'Hello' };
  const repository = {
    findConversation: jest.fn(),
    createMessage: jest.fn(),
  };
  const notifications = { notify: jest.fn() };
  const service = new ChatService(repository as never, notifications as never);

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findConversation.mockResolvedValue(conversation);
    repository.createMessage.mockResolvedValue({ message, created: true });
    notifications.notify.mockResolvedValue({ id: 'notification-1' });
  });

  it('notifies the other participant when a message is first created', async () => {
    await expect(
      service.send(senderId, conversationId, ' Hello ', idempotencyKey),
    ).resolves.toMatchObject({ message, created: true });
    expect(repository.createMessage).toHaveBeenCalledWith(
      conversationId,
      senderId,
      'Hello',
      idempotencyKey,
    );
    expect(notifications.notify).toHaveBeenCalledTimes(1);
  });

  it('retries notification persistence with the same message-derived key', async () => {
    repository.createMessage.mockResolvedValue({ message, created: false });

    await expect(
      service.send(senderId, conversationId, 'Hello', idempotencyKey),
    ).resolves.toMatchObject({ message, created: false });
    expect(notifications.notify).toHaveBeenCalledTimes(1);
    expect(notifications.notify).toHaveBeenCalledWith(
      'freelancer-1',
      'NEW_MESSAGE',
      'New message',
      'Hello',
      { conversationId, messageId: message.id },
      `chat-message:${message.id}`,
    );
  });

  it('recovers notification persistence after the message was committed', async () => {
    repository.createMessage
      .mockResolvedValueOnce({ message, created: true })
      .mockResolvedValueOnce({ message, created: false });
    notifications.notify
      .mockRejectedValueOnce(new Error('notification database unavailable'))
      .mockResolvedValueOnce({ id: 'notification-1' });

    await expect(
      service.send(senderId, conversationId, 'Hello', idempotencyKey),
    ).rejects.toThrow('notification database unavailable');
    await expect(
      service.send(senderId, conversationId, 'Hello', idempotencyKey),
    ).resolves.toMatchObject({ message, created: false });

    expect(notifications.notify).toHaveBeenCalledTimes(2);
    expect(notifications.notify).toHaveBeenNthCalledWith(
      1,
      'freelancer-1',
      'NEW_MESSAGE',
      'New message',
      'Hello',
      { conversationId, messageId: message.id },
      `chat-message:${message.id}`,
    );
    expect(notifications.notify).toHaveBeenNthCalledWith(
      2,
      'freelancer-1',
      'NEW_MESSAGE',
      'New message',
      'Hello',
      { conversationId, messageId: message.id },
      `chat-message:${message.id}`,
    );
  });
});
