import { JobStatus, ProposalStatus } from '@prisma/client';
import { MarketplaceRepository } from '../repositories/marketplace.repository';

describe('MarketplaceRepository job lifecycle predicates', () => {
  const jobUpdateMany = jest.fn();
  const proposalUpdateMany = jest.fn();
  const tx = {
    job: { updateMany: jobUpdateMany },
    proposal: { updateMany: proposalUpdateMany },
  };
  const db = {
    job: { updateMany: jobUpdateMany },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    ),
  };
  const repository = new MarketplaceRepository(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
    jobUpdateMany.mockResolvedValue({ count: 1 });
    proposalUpdateMany.mockResolvedValue({ count: 0 });
  });

  it.each([
    [JobStatus.DRAFT, JobStatus.OPEN],
    [JobStatus.OPEN, JobStatus.PAUSED],
    [JobStatus.PAUSED, JobStatus.OPEN],
  ])(
    'conditionally transitions an owned job from %s to %s',
    async (from, to) => {
      await repository.transitionJob('job-1', 'client-user-1', [from], to);

      expect(jobUpdateMany).toHaveBeenCalledWith({
        where: {
          id: 'job-1',
          client: { userId: 'client-user-1' },
          status: { in: [from] },
        },
        data: { status: to },
      });
    },
  );

  it('cancels only an owned pre-award job and declines active proposals atomically', async () => {
    await repository.cancelJob('job-1', 'client-user-1');

    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(jobUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'job-1',
        client: { userId: 'client-user-1' },
        status: {
          in: [JobStatus.DRAFT, JobStatus.OPEN, JobStatus.PAUSED],
        },
        contracts: { none: {} },
      },
      data: { status: JobStatus.CANCELLED },
    });
    expect(proposalUpdateMany).toHaveBeenCalledWith({
      where: {
        jobId: 'job-1',
        status: { in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED] },
      },
      data: { status: ProposalStatus.DECLINED },
    });
  });

  it('does not decline proposals when the conditional cancellation loses', async () => {
    jobUpdateMany.mockResolvedValue({ count: 0 });

    await repository.cancelJob('job-1', 'client-user-1');

    expect(proposalUpdateMany).not.toHaveBeenCalled();
  });
});
