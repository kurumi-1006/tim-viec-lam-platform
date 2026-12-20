import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { ProfilesRepository } from '../repositories/profiles.repository';

describe('ProfilesRepository public freelancer projection', () => {
  type PublicFreelancerQuery = {
    where: Prisma.FreelancerProfileWhereInput;
    select: Prisma.FreelancerProfileSelect;
  };
  const findFirstMock = jest.fn((query: PublicFreelancerQuery) => {
    void query;
    return Promise.resolve(null);
  });
  const repository = new ProfilesRepository({
    freelancerProfile: { findFirst: findFirstMock },
  } as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    findFirstMock.mockResolvedValue(null);
  });

  it('exposes only active profiles and selects public identity fields', async () => {
    await repository.findPublicFreelancer('freelancer-1');

    expect(findFirstMock).toHaveBeenCalledTimes(1);
    const query = findFirstMock.mock.calls[0][0];
    expect(query.where).toEqual({
      id: 'freelancer-1',
      user: { accountStatus: 'ACTIVE' },
    });
    expect(query.select.user).toEqual({
      select: { id: true, displayName: true, avatarUrl: true },
    });
    expect(query.select).not.toHaveProperty('resumes');
    expect(query.select).not.toHaveProperty('wallet');
  });
});

describe('ProfilesRepository company follows', () => {
  const organizationFindUnique = jest.fn();
  const clientFindUnique = jest.fn();
  const createMany = jest.fn();
  const deleteMany = jest.fn();
  const findMany = jest.fn();
  const repository = new ProfilesRepository({
    organization: { findUnique: organizationFindUnique },
    clientProfile: { findUnique: clientFindUnique },
    companyFollow: { createMany, deleteMany, findMany },
  } as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('resolves an organization target by its ID', async () => {
    organizationFindUnique.mockResolvedValue({ id: 'org-1' });
    await expect(
      repository.resolveCompanyFollowTarget('organization', 'org-1'),
    ).resolves.toEqual({
      organizationId: 'org-1',
      clientProfileId: null,
    });
    expect(organizationFindUnique).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      select: { id: true },
    });
  });

  it('canonicalizes an organization-backed client profile', async () => {
    clientFindUnique.mockResolvedValue({
      id: 'client-1',
      organizationId: 'org-1',
    });
    await expect(
      repository.resolveCompanyFollowTarget('client', 'client-1'),
    ).resolves.toEqual({
      organizationId: 'org-1',
      clientProfileId: null,
    });
  });

  it('stores follows idempotently and scopes removal to the owner', async () => {
    createMany.mockResolvedValue({ count: 0 });
    deleteMany.mockResolvedValue({ count: 1 });
    const target = { organizationId: 'org-1', clientProfileId: null };
    await repository.createCompanyFollow('user-1', target);
    await repository.deleteCompanyFollow('user-1', target);
    expect(createMany).toHaveBeenCalledWith({
      data: [{ userId: 'user-1', ...target }],
      skipDuplicates: true,
    });
    expect(deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', ...target },
    });
  });
});
