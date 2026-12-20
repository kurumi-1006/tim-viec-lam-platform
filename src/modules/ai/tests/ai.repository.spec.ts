import { ConflictException } from '@nestjs/common';
import { AiChatAnswerSource, Prisma } from '@prisma/client';
import { AiRepository } from '../repositories/ai.repository';

describe('AiRepository generation lease fencing', () => {
  const generationLock = new Date('2026-11-20T00:01:30.000Z');

  it('does not append an assistant message after another turn reclaims the lease', async () => {
    const tx = {
      aiChatConversation: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUniqueOrThrow: jest.fn(),
      },
      aiChatMessage: { create: jest.fn() },
    };
    const db = {
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    };
    const repository = new AiRepository(db as never);

    await expect(
      repository.completeChatTurn(
        'conversation-1',
        generationLock,
        'Stale answer',
        {
          source: AiChatAnswerSource.SYSTEM,
          suggestions: [],
          relatedJobs: [],
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.aiChatConversation.updateMany).toHaveBeenCalledWith({
      where: { id: 'conversation-1', generationLockedUntil: generationLock },
      data: { generationLockedUntil: null },
    });
    expect(tx.aiChatMessage.create).not.toHaveBeenCalled();
    expect(tx.aiChatConversation.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('releases only the matching generation lease', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const repository = new AiRepository({
      aiChatConversation: { updateMany },
    } as never);

    await repository.releaseChatTurn('conversation-1', generationLock);

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'conversation-1', generationLockedUntil: generationLock },
      data: { generationLockedUntil: null },
    });
  });
});

describe('AiRepository freelancer assessment context', () => {
  it('loads recent resume evidence and portfolio projects for skills assessment', async () => {
    const findUniqueOrThrow = jest.fn().mockResolvedValue({});
    const repository = new AiRepository({
      freelancerProfile: { findUniqueOrThrow },
    } as never);

    await repository.findFreelancer('user-1', true);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      include: {
        skills: { include: { skill: true } },
        resumes: { orderBy: { createdAt: 'desc' }, take: 1 },
        portfolio: {
          orderBy: { sortOrder: 'asc' },
          take: 20,
          select: { title: true, description: true, skills: true },
        },
      },
    });
  });
});

describe('AiRepository job recommendation candidate scope', () => {
  it('loads only open jobs in the requested category and includes preference filter data', async () => {
    const findMany = jest
      .fn<Promise<unknown[]>, [Prisma.JobFindManyArgs]>()
      .mockResolvedValue([]);
    const repository = new AiRepository({ job: { findMany } } as never);

    await repository.findOpenJobs('user-1', 'profile-1', 'EMPLOYMENT');

    const [query] = findMany.mock.calls[0];
    expect(query.where).toEqual({
      status: 'OPEN',
      category: 'EMPLOYMENT',
      client: { userId: { not: 'user-1' } },
      proposals: { none: { freelancerProfileId: 'profile-1' } },
      applications: { none: { applicantUserId: 'user-1' } },
    });
    expect(query.include?.organization).toEqual({
      select: { industry: true, countryCode: true },
    });
    expect(query.include?.locations).toBeDefined();
  });
});
