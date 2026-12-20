import { JobCategory, JobStatus, ProposalStatus } from '@prisma/client';
import { ProposalsRepository } from '../repositories/proposals.repository';

describe('ProposalsRepository state transition predicates', () => {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const queryRaw = jest.fn();
  const create = jest.fn();
  const tx = { $queryRaw: queryRaw, proposal: { create } };
  const db = {
    proposal: { updateMany },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    ),
  };
  const repository = new ProposalsRepository(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
    queryRaw.mockResolvedValue([
      { status: JobStatus.OPEN, category: JobCategory.FREELANCE },
    ]);
    create.mockResolvedValue({ id: 'proposal-1' });
  });

  it('only moves a pending proposal into the shortlisted state', async () => {
    await repository.updateStatus('proposal-1', ProposalStatus.SHORTLISTED);

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'proposal-1',
        status: { in: [ProposalStatus.PENDING] },
        job: { status: JobStatus.OPEN },
      },
      data: { status: ProposalStatus.SHORTLISTED },
    });
  });

  it.each([ProposalStatus.DECLINED, ProposalStatus.WITHDRAWN])(
    'allows a proposal in an active review state to transition to %s',
    async (status) => {
      await repository.updateStatus('proposal-1', status);

      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: 'proposal-1',
          status: {
            in: [ProposalStatus.PENDING, ProposalStatus.SHORTLISTED],
          },
          job: { status: JobStatus.OPEN },
        },
        data: { status },
      });
    },
  );

  it('locks and rechecks the freelance job before creating a proposal', async () => {
    const input = {
      jobId: 'job-1',
      freelancerProfileId: 'freelancer-profile-1',
      coverLetter: 'A sufficiently detailed proposal for this project.',
      bidAmount: 125,
      currency: 'USD',
    };

    await expect(repository.create(input as never)).resolves.toEqual({
      id: 'proposal-1',
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ data: input });
  });

  it.each([
    {
      jobRows: [{ status: JobStatus.CANCELLED, category: JobCategory.FREELANCE }],
    },
    { jobRows: [{ status: JobStatus.OPEN, category: JobCategory.EMPLOYMENT }] },
    { jobRows: [] },
  ])('does not create a proposal when the locked job is unavailable', async ({ jobRows }) => {
    queryRaw.mockResolvedValue(jobRows);

    await expect(
      repository.create({ jobId: 'job-1' } as never),
    ).resolves.toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
