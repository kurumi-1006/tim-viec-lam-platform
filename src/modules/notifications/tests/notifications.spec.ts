import { NotificationService } from '../services/notifications.service';

describe('NotificationService', () => {
  it('persists the in-app notification and outbox entry before enqueueing email', async () => {
    const notification = {
      id: 'notification-id',
      userId: 'user-id',
      type: 'MESSAGE',
      title: 'New message',
      body: 'Message content',
    };
    const repository = {
      persist: jest
        .fn()
        .mockResolvedValue({ notification, outboxId: 'outbox-id' }),
    };
    const queue = { enqueue: jest.fn().mockResolvedValue(undefined) };
    const service = new NotificationService(
      repository as never,
      queue as never,
    );

    await expect(
      service.notify(
        'user-id',
        'MESSAGE',
        'New message',
        'Message content',
        undefined,
        'message-notification-1',
      ),
    ).resolves.toEqual({
      id: 'notification-id',
      userId: 'user-id',
      type: 'MESSAGE',
      title: 'New message',
      body: 'Message content',
    });
    expect(repository.persist).toHaveBeenCalledWith(
      'user-id',
      'MESSAGE',
      'New message',
      'Message content',
      undefined,
      'message-notification-1',
    );
    expect(queue.enqueue).toHaveBeenCalledWith('outbox-id');
  });
});
