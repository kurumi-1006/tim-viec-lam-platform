import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContractStatus } from '@prisma/client';
import { ReviewsService } from '../services/reviews.service';

describe('ReviewsService', () => {
  const contract = {
    id: 'contract-id',
    status: ContractStatus.COMPLETED,
    client: { userId: 'client-user' },
    freelancer: { userId: 'freelancer-user' },
  };
  const repository = {
    findContractParticipants: jest.fn(),
    create: jest.fn(),
  };
  const notifications = { notify: jest.fn().mockResolvedValue({}) };
  const service = new ReviewsService(
    repository as never,
    notifications as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lets the client review the freelancer after completion', async () => {
    repository.findContractParticipants.mockResolvedValue(contract);
    repository.create.mockResolvedValue({ id: 'review-1' });

    await expect(
      service.create('client-user', 'contract-id', { rating: 5 }),
    ).resolves.toEqual({ id: 'review-1' });
    expect(repository.create).toHaveBeenCalledWith({
      reviewerUserId: 'client-user',
      subjectUserId: 'freelancer-user',
      rating: 5,
      contractId: 'contract-id',
      comment: '',
    });
  });

  it('lets the freelancer review the client after completion', async () => {
    repository.findContractParticipants.mockResolvedValue(contract);
    repository.create.mockResolvedValue({ id: 'review-2' });

    await service.create('freelancer-user', 'contract-id', { rating: 4 });
    expect(repository.create).toHaveBeenCalledWith({
      reviewerUserId: 'freelancer-user',
      subjectUserId: 'client-user',
      contractId: 'contract-id',
      rating: 4,
      comment: '',
    });
  });

  it('rejects reviews from users outside the contract', async () => {
    repository.findContractParticipants.mockResolvedValue(contract);
    await expect(
      service.create('other-user', 'contract-id', { rating: 4 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('requires a completed contract', async () => {
    repository.findContractParticipants.mockResolvedValue({
      ...contract,
      status: ContractStatus.ACTIVE,
    });
    await expect(
      service.create('client-user', 'contract-id', { rating: 4 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('translates duplicate reviews to a conflict response', async () => {
    repository.findContractParticipants.mockResolvedValue(contract);
    repository.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.create('client-user', 'contract-id', { rating: 4 }),
    ).rejects.toThrow('You have already reviewed this contract.');
  });
});
