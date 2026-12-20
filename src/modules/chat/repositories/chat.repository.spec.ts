import { ConflictException } from '@nestjs/common';
import { ChatRepository } from './chat.repository';

describe('ChatRepository message idempotency', () => {
  const conversationId = '00000000-0000-4000-8000-000000000001';
  const senderId = '00000000-0000-4000-8000-000000000002';
  const key = '00000000-0000-4000-8000-000000000003';
  const message = {
    id: '00000000-0000-4000-8000-000000000004',
    conversationId,
    senderId,
    body: 'Hello',
    idempotencyKey: key,
  };
  const db = {
    message: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const repository = new ChatRepository(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
    db.message.create.mockResolvedValue(message);
    db.message.findUnique.mockResolvedValue(message);
  });

  it('creates a message with its client retry key', async () => {
    await expect(
      repository.createMessage(conversationId, senderId, 'Hello', key),
    ).resolves.toEqual({ message, created: true });
    expect(db.message.create).toHaveBeenCalledWith({
      data: { conversationId, senderId, body: 'Hello', idempotencyKey: key },
    });
  });

  it('returns the original message when a retry hits the unique key', async () => {
    db.message.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      repository.createMessage(conversationId, senderId, 'Hello', key),
    ).resolves.toEqual({ message, created: false });
    expect(db.message.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: key },
    });
  });

  it('rejects reusing a key for different message content or ownership', async () => {
    db.message.create.mockRejectedValue({ code: 'P2002' });
    db.message.findUnique.mockResolvedValue({ ...message, body: 'Changed' });

    await expect(
      repository.createMessage(conversationId, senderId, 'Hello', key),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
