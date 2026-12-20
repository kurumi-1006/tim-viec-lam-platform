import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ContractService } from '../services/contracts.service';

describe('ContractService cancellation permissions', () => {
  const request = {
    id: 'cancel-1',
    requesterUserId: 'client-1',
    status: 'PENDING',
    contract: {
      id: 'contract-1',
      currency: 'USD',
      client: { userId: 'client-1' },
      freelancer: { userId: 'freelancer-1' },
      job: { title: 'Demo API' },
    },
  };
  const contracts = {
    findContract: jest.fn().mockResolvedValue({
      id: 'contract-1',
      status: 'ACTIVE',
      currency: 'USD',
      client: { userId: 'client-1' },
      freelancer: { userId: 'freelancer-1' },
      job: { title: 'Demo API' },
    }),
    requestCancellation: jest.fn().mockResolvedValue({ id: 'cancel-1' }),
    findCancellationRequest: jest.fn().mockResolvedValue(request),
    respondCancellation: jest
      .fn()
      .mockResolvedValue({ cancelled: true, refundedAmount: 50 }),
  };
  const notifications = { notify: jest.fn().mockResolvedValue({}) };
  const service = new ContractService(
    contracts as never,
    notifications as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    contracts.findContract.mockResolvedValue({
      id: 'contract-1',
      status: 'ACTIVE',
      currency: 'USD',
      client: { userId: 'client-1' },
      freelancer: { userId: 'freelancer-1' },
      job: { title: 'Demo API' },
    });
    contracts.requestCancellation.mockResolvedValue({ id: 'cancel-1' });
    contracts.findCancellationRequest.mockResolvedValue(request);
    contracts.respondCancellation.mockResolvedValue({
      cancelled: true,
      refundedAmount: 50,
    });
  });

  it('reports a conflict when another cancellation request is already pending', async () => {
    contracts.requestCancellation.mockResolvedValue(null);

    await expect(
      service.requestCancellation('client-1', 'contract-1', {
        reason: 'The scope changed significantly.',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('prevents a non-participant from answering a cancellation request', async () => {
    await expect(
      service.respondCancellation('stranger', 'cancel-1', true),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(contracts.respondCancellation).not.toHaveBeenCalled();
  });

  it('prevents the requester from approving their own request', async () => {
    await expect(
      service.respondCancellation('client-1', 'cancel-1', true),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(contracts.respondCancellation).not.toHaveBeenCalled();
  });

  it('rejects a cancellation request that was already answered', async () => {
    contracts.findCancellationRequest.mockResolvedValue({
      ...request,
      status: 'ACCEPTED',
    });
    await expect(
      service.respondCancellation('freelancer-1', 'cancel-1', true),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(contracts.respondCancellation).not.toHaveBeenCalled();
  });

  it('does not cancel a legacy non-USD contract or refund it as USD', async () => {
    contracts.findCancellationRequest.mockResolvedValue({
      ...request,
      contract: { ...request.contract, currency: 'VND' },
    });
    await expect(
      service.respondCancellation('freelancer-1', 'cancel-1', true),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(contracts.respondCancellation).not.toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('reports wallet currency conflicts without sending a cancellation notification', async () => {
    contracts.respondCancellation.mockRejectedValue(
      new Error('WALLET_CURRENCY_UNSUPPORTED'),
    );
    await expect(
      service.respondCancellation('freelancer-1', 'cancel-1', true),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('notifies the requester when the other party accepts and refunds escrow', async () => {
    await expect(
      service.respondCancellation('freelancer-1', 'cancel-1', true),
    ).resolves.toMatchObject({ cancelled: true, refundedAmount: 50 });
    expect(notifications.notify).toHaveBeenCalledWith(
      'client-1',
      'CONTRACT_CANCELLED',
      'Contract cancelled',
      expect.stringContaining('USD 50.00'),
      expect.any(Object),
    );
  });
});
