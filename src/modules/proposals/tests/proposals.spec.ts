import { ConflictException, ForbiddenException } from '@nestjs/common';
import { JobCategory, JobStatus, ProposalStatus } from '@prisma/client';

jest.mock('../../notifications/services/notifications.service', () => ({
  NotificationService: class NotificationService {},
}));

import { ProposalsService } from '../services/proposals.service';

describe('ProposalsService negotiation and award rules', () => {
  const proposal = {
    id: 'proposal-1',
    jobId: 'job-1',
    freelancerProfileId: 'profile-1',
    bidAmount: 100,
    offerVersion: 0,
    status: ProposalStatus.PENDING,
    job: {
      id: 'job-1',
      title: 'Demo API',
      status: JobStatus.OPEN,
      type: 'FIXED',
      clientProfileId: 'client-profile',
      client: { userId: 'client-1', id: 'client-profile' },
    },
    freelancer: { id: 'profile-1', userId: 'freelancer-1' },
    offers: [],
  };
  const repository = {
    findFreelancer: jest.fn(),
    findJob: jest.fn(),
    create: jest.fn(),
    findProposal: jest.fn(),
    counterOffer: jest.fn(),
    award: jest.fn(),
    updateStatus: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const notifications = { notify: jest.fn().mockResolvedValue({}) };
  const service = new ProposalsService(
    repository as never,
    notifications as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findProposal.mockResolvedValue(proposal);
    repository.findFreelancer.mockResolvedValue({
      id: 'profile-1',
      headline: 'Frontend developer',
    });
    repository.findJob.mockResolvedValue({
      ...proposal.job,
      category: JobCategory.FREELANCE,
      currency: 'USD',
    });
    repository.create.mockResolvedValue({ id: 'proposal-1' });
    repository.counterOffer.mockResolvedValue({ id: 'offer-1', version: 1 });
    repository.award.mockResolvedValue({
      proposal,
      contract: { id: 'contract-1' },
    });
  });

  it('creates a proposal only for an open freelance job and notifies its owner', async () => {
    await expect(
      service.submitProposal('freelancer-1', 'job-1', {
        coverLetter: 'A sufficiently detailed proposal for this project.',
        bidAmount: 100,
      }),
    ).resolves.toEqual({ id: 'proposal-1' });

    expect(repository.create).toHaveBeenCalledWith({
      jobId: 'job-1',
      freelancerProfileId: 'profile-1',
      coverLetter: 'A sufficiently detailed proposal for this project.',
      bidAmount: 100,
      currency: 'USD',
    });
    expect(notifications.notify).toHaveBeenCalledWith(
      'client-1',
      'NEW_PROPOSAL',
      'New proposal received',
      expect.any(String),
      { jobId: 'job-1', proposalId: 'proposal-1' },
    );
  });

  it('rejects a proposal when the job closes between eligibility check and save', async () => {
    repository.create.mockResolvedValue(null);

    await expect(
      service.submitProposal('freelancer-1', 'job-1', {
        coverLetter: 'A sufficiently detailed proposal for this project.',
        bidAmount: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('returns a conflict when the freelancer has already proposed', async () => {
    repository.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.submitProposal('freelancer-1', 'job-1', {
        coverLetter: 'A sufficiently detailed proposal for this project.',
        bidAmount: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('allows only the other party to send the next counter-offer', async () => {
    repository.findProposal.mockResolvedValue({
      ...proposal,
      offerVersion: 1,
      offers: [{ senderUserId: 'client-1', amount: 110 }],
    });
    await service.counter('freelancer-1', 'proposal-1', {
      amount: 105,
      message: 'Could we meet at this amount?',
    });
    expect(repository.counterOffer).toHaveBeenCalledWith(
      expect.objectContaining({
        currentVersion: 1,
        senderUserId: 'freelancer-1',
      }),
    );
  });

  it('prevents the most recent offer sender from countering again', async () => {
    repository.findProposal.mockResolvedValue({
      ...proposal,
      offerVersion: 1,
      offers: [{ senderUserId: 'freelancer-1', amount: 110 }],
    });
    await expect(
      service.counter('freelancer-1', 'proposal-1', {
        amount: 105,
        message: 'Could we meet at this amount?',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.counterOffer).not.toHaveBeenCalled();
  });

  it('only lets the recipient accept the latest offer', async () => {
    repository.findProposal.mockResolvedValue({
      ...proposal,
      offerVersion: 1,
      offers: [{ senderUserId: 'client-1', amount: 110 }],
    });
    await expect(
      service.accept('client-1', 'proposal-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.award).not.toHaveBeenCalled();
    await service.accept('freelancer-1', 'proposal-1');
    expect(repository.award).toHaveBeenCalledWith(
      expect.objectContaining({ expectedOfferVersion: 1, amount: 110 }),
    );
  });

  it('does not send a duplicate shortlist notification when the state is unchanged', async () => {
    repository.findProposal.mockResolvedValue({
      ...proposal,
      status: ProposalStatus.SHORTLISTED,
    });
    repository.updateStatus.mockResolvedValue({ count: 0 });

    await expect(
      service.updateStatus('client-1', proposal.id, ProposalStatus.SHORTLISTED),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(repository.updateStatus).toHaveBeenCalledWith(
      proposal.id,
      ProposalStatus.SHORTLISTED,
    );
    expect(notifications.notify).not.toHaveBeenCalled();
  });
});
