import { JobStatus, ProposalStatus } from '@prisma/client';
import { MarketplaceRepository } from '../repositories/marketplace.repository';

describe('MarketplaceRepository job lifecycle predicates', () => {
  const jobUpdateMany = jest.fn();
  const jobFindUnique = jest.fn();
  const jobSkillDeleteMany = jest.fn();
  const proposalUpdateMany = jest.fn();
  const tx = {
    job: { updateMany: jobUpdateMany, findUnique: jobFindUnique },
    jobSkill: { deleteMany: jobSkillDeleteMany, create: jest.fn() },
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
    jobFindUnique.mockResolvedValue({ id: 'job-1' });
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

  it('stores the first publication timestamp during draft publication', async () => {
    const publishedAt = new Date('2026-12-20T10:00:00.000Z');

    await repository.transitionJob(
      'job-1',
      'client-user-1',
      [JobStatus.DRAFT],
      JobStatus.OPEN,
      { publishedAt },
    );

    expect(jobUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'job-1',
        client: { userId: 'client-user-1' },
        status: { in: [JobStatus.DRAFT] },
      },
      data: { status: JobStatus.OPEN, publishedAt },
    });
  });

  it('updates only an owned editable job and returns the saved record', async () => {
    const result = await repository.updateJob(
      'job-1',
      'client-user-1',
      { title: 'Updated title' },
    );

    expect(result).toEqual({ id: 'job-1' });
    expect(jobUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'job-1',
        client: { userId: 'client-user-1' },
        status: { in: [JobStatus.DRAFT, JobStatus.OPEN] },
      },
      data: { title: 'Updated title' },
    });
    expect(jobFindUnique).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      include: { skills: { include: { skill: true } } },
    });
  });

  it('does not overwrite skills if the job closed before an edit was saved', async () => {
    jobUpdateMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.updateJob('job-1', 'client-user-1', { title: 'Updated title' }, ['React']),
    ).resolves.toBeNull();
    expect(jobSkillDeleteMany).not.toHaveBeenCalled();
    expect(jobFindUnique).not.toHaveBeenCalled();
  });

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
      data: { status: JobStatus.CANCELLED, closedAt: expect.any(Date) },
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
