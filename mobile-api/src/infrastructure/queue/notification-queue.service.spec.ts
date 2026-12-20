import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { NotificationQueueService } from './notification-queue.service';

describe('NotificationQueueService', () => {
  const outboxItem = {
    id: 'outbox-1',
    status: 'QUEUED',
    recipientEmail: 'person@example.test',
    subject: 'Tìm Việc Làm update',
    body: 'Your proposal was updated.',
  };
  const db = {
    notificationOutbox: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn().mockResolvedValue(outboxItem),
      update: jest.fn().mockResolvedValue(outboxItem),
    },
  };
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  const service = new NotificationQueueService(
    { get: () => undefined } as unknown as ConfigService,
    db as never,
    mail as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(service, 'queue', {
      configurable: true,
      value: { add: jest.fn().mockResolvedValue({}) },
    });
    db.notificationOutbox.findUnique.mockResolvedValue(outboxItem);
    mail.send.mockResolvedValue(undefined);
  });

  it('does not create Redis queue workers when disabled for the mobile API', () => {
    const get = jest.fn().mockReturnValue('false');
    const config = {
      get,
    } as unknown as ConfigService;
    const mobileService = new NotificationQueueService(
      config,
      db as never,
      mail as never,
    );

    mobileService.onModuleInit();

    expect(get.mock.calls).toContainEqual([
      'BACKGROUND_WORKERS_ENABLED',
      'true',
    ]);
    expect(mobileService).toMatchObject({
      connection: undefined,
      queue: undefined,
      worker: undefined,
    });
  });

  it('uses a stable BullMQ job ID and records the queued state', async () => {
    await service.enqueue('outbox-1');
    const queue = (service as unknown as { queue: { add: jest.Mock } }).queue;
    expect(queue.add).toHaveBeenCalledWith(
      'deliver-email',
      { outboxId: 'outbox-1' },
      { jobId: 'notification-outbox-1' },
    );
    expect(db.notificationOutbox.updateMany).toHaveBeenCalledWith({
      where: { id: 'outbox-1', status: 'PENDING' },
      data: { status: 'QUEUED' },
    });
  });

  it('keeps the outbox pending when Redis cannot accept a job', async () => {
    const queue = (service as unknown as { queue: { add: jest.Mock } }).queue;
    queue.add.mockRejectedValue(new Error('Redis unavailable'));

    await expect(service.enqueue('outbox-1')).resolves.toBeUndefined();
    expect(db.notificationOutbox.updateMany).not.toHaveBeenCalled();
  });

  it('delivers email and marks the outbox record delivered', async () => {
    const deliver = (
      service as unknown as {
        deliver(job: Job<{ outboxId: string }>): Promise<void>;
      }
    ).deliver.bind(service);
    await deliver({ data: { outboxId: 'outbox-1' } } as Job<{
      outboxId: string;
    }>);

    expect(mail.send).toHaveBeenCalledWith(
      'person@example.test',
      'Tìm Việc Làm update',
      'Your proposal was updated.',
    );
    const dateMatcher: unknown = expect.any(Date);
    expect(db.notificationOutbox.update).toHaveBeenLastCalledWith({
      where: { id: 'outbox-1' },
      data: {
        status: 'DELIVERED',
        deliveredAt: dateMatcher,
        lastError: null,
      },
    });
  });

  it('stores the SMTP error and throws so BullMQ can retry', async () => {
    mail.send.mockRejectedValue(new Error('SMTP unavailable'));
    const deliver = (
      service as unknown as {
        deliver(job: Job<{ outboxId: string }>): Promise<void>;
      }
    ).deliver.bind(service);

    await expect(
      deliver({ data: { outboxId: 'outbox-1' } } as Job<{
        outboxId: string;
      }>),
    ).rejects.toThrow('SMTP unavailable');
    expect(db.notificationOutbox.update).toHaveBeenLastCalledWith({
      where: { id: 'outbox-1' },
      data: { lastError: 'SMTP unavailable' },
    });
  });
});
