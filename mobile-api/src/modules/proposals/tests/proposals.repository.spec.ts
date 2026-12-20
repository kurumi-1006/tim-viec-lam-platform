import { JobStatus, ProposalStatus } from '@prisma/client';
import { ProposalsRepository } from '../repositories/proposals.repository';

describe('ProposalsRepository state transition predicates', () => {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const repository = new ProposalsRepository({
    proposal: { updateMany },
  } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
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
});
