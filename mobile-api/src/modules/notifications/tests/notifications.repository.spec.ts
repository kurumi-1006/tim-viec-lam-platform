import { NotificationsRepository } from '../repositories/notifications.repository';

describe('NotificationsRepository idempotency', () => {
  it('does not expose internal idempotency keys in the notification feed', async () => {
    const db = {
      notification: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const repository = new NotificationsRepository(db as never);

    await repository.listForUser('recipient-1');

    expect(db.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'recipient-1' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      omit: { idempotencyKey: true },
    });
  });

  it('hides freelance-only notification types from the mobile feed', async () => {
    const db = {
      notification: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const repository = new NotificationsRepository(db as never);

    await repository.listForUser('recipient-1', true);

    expect(db.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'recipient-1',
          type: {
            notIn: expect.arrayContaining([
              'NEW_PROPOSAL',
              'CONTRACT_CREATED',
              'MILESTONE_FUNDED',
            ]),
          },
        },
      }),
    );
  });

  it('returns the existing notification and outbox after an idempotency conflict', async () => {
    const notification = {
      id: 'notification-1',
      userId: 'recipient-1',
      idempotencyKey: 'chat-message:message-1',
    };
    const existing = {
      ...notification,
      delivery: { id: 'outbox-1' },
    };
    const db = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
      notification: {
        findUnique: jest.fn().mockResolvedValue(existing),
      },
    };
    const repository = new NotificationsRepository(db as never);

    await expect(
      repository.persist(
        'recipient-1',
        'NEW_MESSAGE',
        'New message',
        'Hello',
        { messageId: 'message-1' },
        'chat-message:message-1',
      ),
    ).resolves.toEqual({ notification, outboxId: 'outbox-1' });
    expect(db.notification.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'chat-message:message-1' },
      include: { delivery: { select: { id: true } } },
    });
  });

  it('rethrows an idempotency conflict if no prior notification can be found', async () => {
    const conflict = { code: 'P2002' };
    const db = {
      $transaction: jest.fn().mockRejectedValue(conflict),
      notification: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const repository = new NotificationsRepository(db as never);

    await expect(
      repository.persist(
        'recipient-1',
        'NEW_MESSAGE',
        'New message',
        'Hello',
        undefined,
        'chat-message:message-1',
      ),
    ).rejects.toBe(conflict);
  });
});
