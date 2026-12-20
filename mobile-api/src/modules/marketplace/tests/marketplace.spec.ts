import { BadRequestException } from '@nestjs/common';
import { JobCategory, JobStatus, Prisma } from '@prisma/client';
import { MarketplaceRepository } from '../repositories/marketplace.repository';
import { MarketplaceService } from '../services/marketplace.service';

function mockListJobs() {
  return jest
    .fn<
      ReturnType<MarketplaceRepository['listJobs']>,
      Parameters<MarketplaceRepository['listJobs']>
    >()
    .mockResolvedValue({ items: [], total: 0 });
}

describe('MarketplaceService job organization ownership', () => {
  const job = {
    title: 'Frontend implementation project',
    description:
      'Build an accessible interface for a small product team and document the result.',
    type: 'FIXED' as const,
    skills: ['React'],
  };

  it.each([
    [{ id: 'client-1', organizationId: 'organization-1' }, 'organization-1'],
    [{ id: 'client-2', organizationId: null }, null],
  ])(
    'assigns the client profile organization to the new job (%s)',
    async (client, organizationId) => {
      const repository = {
        findClient: jest.fn().mockResolvedValue(client),
        assertActiveSkills: jest.fn().mockResolvedValue(undefined),
        createJob: jest.fn().mockResolvedValue({ id: 'job-1' }),
      };
      const service = new MarketplaceService(repository as never);

      await service.createJob('user-1', job);

      expect(repository.createJob).toHaveBeenCalledWith(
        expect.objectContaining({
          clientProfileId: client.id,
          organizationId,
        }),
      );
    },
  );
});

describe('MarketplaceService opportunity category invariants', () => {
  const validJob = {
    title: 'Frontend implementation project',
    description:
      'Build an accessible interface for a small product team and document the result.',
    type: 'FIXED' as const,
    skills: ['React'],
  };

  it('rejects a category change that the employer UI does not allow', async () => {
    const repository = {
      findJobForOwner: jest.fn().mockResolvedValue({
        id: 'job-1',
        clientProfileId: 'client-1',
        category: JobCategory.EMPLOYMENT,
        status: JobStatus.DRAFT,
        currency: 'VND',
        employmentType: 'FULL_TIME',
        budgetMin: null,
        budgetMax: null,
        salaryMin: null,
        salaryMax: null,
      }),
      findClient: jest.fn().mockResolvedValue({ id: 'client-1' }),
      updateJob: jest.fn(),
    };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.updateJob('user-1', 'job-1', {
        category: JobCategory.FREELANCE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.updateJob).not.toHaveBeenCalled();
  });

  it('rejects salary ranges on a freelance project', async () => {
    const repository = {
      findClient: jest.fn(),
      assertActiveSkills: jest.fn(),
      createJob: jest.fn(),
    };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.createJob('user-1', {
        ...validJob,
        category: JobCategory.FREELANCE,
        currency: 'USD',
        salaryMin: 100,
        salaryMax: 200,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createJob).not.toHaveBeenCalled();
  });

  it('rejects project budgets on an employment listing', async () => {
    const repository = {
      findClient: jest.fn(),
      assertActiveSkills: jest.fn(),
      createJob: jest.fn(),
    };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.createJob('user-1', {
        ...validJob,
        category: JobCategory.EMPLOYMENT,
        employmentType: 'FULL_TIME',
        currency: 'VND',
        budgetMin: 100,
        budgetMax: 200,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createJob).not.toHaveBeenCalled();
  });

  it('rejects an experience requirement on a freelance listing', async () => {
    const repository = {
      findClient: jest.fn(),
      assertActiveSkills: jest.fn(),
      createJob: jest.fn(),
    };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.createJob('user-1', {
        ...validJob,
        category: JobCategory.FREELANCE,
        currency: 'USD',
        minExperienceMonths: 12,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createJob).not.toHaveBeenCalled();
  });
});

describe('MarketplaceService mobile employment-only surface', () => {
  const previousSurface = process.env.API_SURFACE;

  beforeEach(() => {
    process.env.API_SURFACE = 'mobile';
  });
  afterAll(() => {
    if (previousSurface === undefined) delete process.env.API_SURFACE;
    else process.env.API_SURFACE = previousSurface;
  });

  it('forces search and saved feed to employment jobs', async () => {
    const repository = {
      listJobs: mockListJobs(),
    };
    const service = new MarketplaceService(repository as never);
    await service.listJobs({
      category: JobCategory.FREELANCE,
      page: 1,
      limit: 20,
    });
    expect(repository.listJobs.mock.calls[0]?.[0]).toMatchObject({
      category: JobCategory.EMPLOYMENT,
      currency: 'VND',
    });
  });

  it('rejects USD currency when creating a mobile employment listing', async () => {
    const repository = { createJob: jest.fn(), findClient: jest.fn() };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.createJob('user-1', {
        title: 'Backend engineer',
        description: 'Build and maintain APIs for our product and team.',
        type: 'FIXED',
        employmentType: 'FULL_TIME',
        currency: 'USD',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.findClient).not.toHaveBeenCalled();
  });

  it('defaults mobile employer job creation to an employment listing', async () => {
    const repository = {
      findClient: jest
        .fn()
        .mockResolvedValue({ id: 'client-1', organizationId: null }),
      assertActiveSkills: jest.fn().mockResolvedValue(undefined),
      createJob: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };
    const service = new MarketplaceService(repository as never);
    await service.createJob('user-1', {
      title: 'Backend engineer',
      description: 'Build and maintain APIs for our product and team.',
      type: 'FIXED',
      employmentType: 'FULL_TIME',
    });
    expect(repository.createJob).toHaveBeenCalledWith(
      expect.objectContaining({
        category: JobCategory.EMPLOYMENT,
        currency: 'VND',
      }),
    );
  });

  it('rejects explicit freelance creation through mobile API', async () => {
    const repository = { createJob: jest.fn(), findClient: jest.fn() };
    const service = new MarketplaceService(repository as never);
    await expect(
      service.createJob('user-1', {
        title: 'Frontend implementation project',
        description: 'Build an accessible interface for a small product team.',
        type: 'FIXED',
        category: JobCategory.FREELANCE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.findClient).not.toHaveBeenCalled();
  });

  it('does not reveal a freelance job through mobile details', async () => {
    const repository = {
      findJob: jest.fn().mockResolvedValue({
        id: 'job-1',
        status: JobStatus.OPEN,
        category: JobCategory.FREELANCE,
      }),
    };
    const service = new MarketplaceService(repository as never);
    await expect(service.getJob('job-1')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('does not reveal an employment job denominated in USD through mobile details', async () => {
    const repository = {
      findJob: jest.fn().mockResolvedValue({
        id: 'job-2',
        status: JobStatus.OPEN,
        category: JobCategory.EMPLOYMENT,
        currency: 'USD',
      }),
    };
    const service = new MarketplaceService(repository as never);

    await expect(service.getJob('job-2')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('MarketplaceService job search industry filter', () => {
  it('matches the saved organization industry field case-insensitively', async () => {
    const listJobs = mockListJobs();
    const repository = {
      listJobs,
    };
    const service = new MarketplaceService(repository as never);

    await service.listJobs({
      category: JobCategory.EMPLOYMENT,
      page: 1,
      limit: 20,
      industry: '  Software  ',
    });

    const [where, page, limit, sortOrder] = listJobs.mock.calls[0];
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          organization: {
            is: {
              industry: { contains: 'Software', mode: 'insensitive' },
            },
          },
        },
      ]),
    );
    expect([page, limit, sortOrder]).toEqual([1, 20, 'newest']);
  });
});

describe('MarketplaceService current province location filter', () => {
  it('includes legacy province addresses merged into Ho Chi Minh City', async () => {
    const listJobs = mockListJobs();
    const repository = {
      listJobs,
    };
    const service = new MarketplaceService(repository as never);

    await service.listJobs({
      category: JobCategory.EMPLOYMENT,
      page: 1,
      limit: 20,
      location: 'Thành phố Hồ Chí Minh',
    });

    const [where] = listJobs.mock.calls[0];
    const locationFilters = (where.AND as Prisma.JobWhereInput[]).find(
      (condition) => condition.OR !== undefined && Array.isArray(condition.OR),
    );
    expect(locationFilters?.OR).toEqual(
      expect.arrayContaining([
        { location: { contains: 'Bình Dương', mode: 'insensitive' } },
        { location: { contains: 'Bà Rịa - Vũng Tàu', mode: 'insensitive' } },
      ]),
    );
  });
});

describe('MarketplaceService verified company filter', () => {
  it('matches verified organizations and verified standalone client profiles', async () => {
    const repository = {
      listJobs: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    };
    const service = new MarketplaceService(repository as never);

    await service.listJobs({
      category: JobCategory.EMPLOYMENT,
      page: 1,
      limit: 20,
      companyType: 'VERIFIED',
    });

    expect(repository.listJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        OR: [
          { organization: { is: { verificationStatus: 'VERIFIED' } } },
          {
            AND: [
              { organizationId: null },
              { client: { is: { verificationStatus: 'VERIFIED' } } },
            ],
          },
        ],
      }),
      1,
      20,
      'newest',
    );
  });
});

describe('MarketplaceService employment filters', () => {
  it.each([
    ['NONE', { equals: 0 }],
    ['UNDER_1', { gt: 0, lt: 12 }],
    ['2', { gte: 24, lt: 36 }],
    ['OVER_5', { gte: 72 }],
  ] as const)(
    'maps experience band %s to the job requirement field',
    async (experience, expected) => {
      const listJobs = mockListJobs();
      const repository = {
        listJobs,
      };
      const service = new MarketplaceService(repository as never);

      await service.listJobs({
        category: JobCategory.EMPLOYMENT,
        page: 1,
        limit: 20,
        experience,
      });

      expect(listJobs.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          category: JobCategory.EMPLOYMENT,
          minExperienceMonths: expected,
        }),
      );
    },
  );

  it.each([
    ['ANY', 80],
    ['FREQUENT', 80],
    ['OUTSTANDING', 90],
  ] as const)(
    'uses the configured response threshold for %s',
    async (responseBadge, threshold) => {
      const listJobs = mockListJobs();
      const jobIdsWithResponseRateAtLeast = jest
        .fn<
          ReturnType<MarketplaceRepository['jobIdsWithResponseRateAtLeast']>,
          Parameters<MarketplaceRepository['jobIdsWithResponseRateAtLeast']>
        >()
        .mockResolvedValue(['job-qualified']);
      const repository = {
        jobIdsWithResponseRateAtLeast,
        listJobs,
      };
      const service = new MarketplaceService(repository as never);
      const before = Date.now();

      await service.listJobs({
        category: JobCategory.EMPLOYMENT,
        page: 1,
        limit: 20,
        responseBadge,
      });

      expect(jobIdsWithResponseRateAtLeast).toHaveBeenCalledWith(
        threshold,
        expect.any(Date),
        2,
      );
      const cutoff = jobIdsWithResponseRateAtLeast.mock.calls[0][1];
      expect(cutoff.getTime()).toBeGreaterThanOrEqual(
        before - 3 * 24 * 60 * 60 * 1000 - 100,
      );
      expect(listJobs.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          id: { in: ['job-qualified'] },
        }),
      );
    },
  );

  it('rejects employment-only filters for freelance searches', async () => {
    const repository = { listJobs: jest.fn() };
    const service = new MarketplaceService(repository as never);

    await expect(
      service.listJobs({
        category: JobCategory.FREELANCE,
        experience: 'NONE',
        page: 1,
        limit: 20,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.listJobs).not.toHaveBeenCalled();
  });
});
