import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { ObjectStorageService } from '../../../modules/ai/services/object-storage.service';
import { ProfilesRepository } from '../repositories/profiles.repository';
import { ProfilesService } from '../services/profiles.service';

describe('ProfilesService company logos', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const config = {
    get: jest.fn(() => 'http://localhost:3000'),
  } as unknown as ConfigService;
  const findByUserIdMock = jest.fn();
  const findClientLogoTargetMock = jest.fn();
  const updateClientCompanyLogoMock = jest.fn();
  const hasCurrentCompanyLogoMock = jest.fn();
  const findUserAvatarMock = jest.fn();
  const updateUserAvatarMock = jest.fn();
  const hasCurrentUserAvatarMock = jest.fn();
  const saveJobPreferencesMock = jest.fn();
  const getJobPreferencesMock = jest.fn();
  const listCompanyFollowsMock = jest.fn();
  const resolveCompanyFollowTargetMock = jest.fn();
  const createCompanyFollowMock = jest.fn();
  const deleteCompanyFollowMock = jest.fn();
  const findPublicFreelancerMock = jest.fn();
  const findPublicReviewsMock = jest.fn();
  const createWorkExperienceMock = jest.fn();
  const deleteWorkExperienceMock = jest.fn();
  const createEducationMock = jest.fn();
  const deleteEducationMock = jest.fn();
  const createCredentialMock = jest.fn();
  const deleteCredentialMock = jest.fn();
  const repository = {
    findByUserId: findByUserIdMock,
    findClientLogoTarget: findClientLogoTargetMock,
    updateClientCompanyLogo: updateClientCompanyLogoMock,
    hasCurrentCompanyLogo: hasCurrentCompanyLogoMock,
    findUserAvatar: findUserAvatarMock,
    updateUserAvatar: updateUserAvatarMock,
    hasCurrentUserAvatar: hasCurrentUserAvatarMock,
    saveJobPreferences: saveJobPreferencesMock,
    getJobPreferences: getJobPreferencesMock,
    listCompanyFollows: listCompanyFollowsMock,
    resolveCompanyFollowTarget: resolveCompanyFollowTargetMock,
    createCompanyFollow: createCompanyFollowMock,
    deleteCompanyFollow: deleteCompanyFollowMock,
    findPublicFreelancer: findPublicFreelancerMock,
    findPublicReviews: findPublicReviewsMock,
    createWorkExperience: createWorkExperienceMock,
    deleteWorkExperience: deleteWorkExperienceMock,
    createEducation: createEducationMock,
    deleteEducation: deleteEducationMock,
    createCredential: createCredentialMock,
    deleteCredential: deleteCredentialMock,
  } as unknown as ProfilesRepository;
  const putMock = jest.fn();
  const deleteMock = jest.fn();
  const getMock = jest.fn();
  const storage = {
    put: putMock,
    delete: deleteMock,
    get: getMock,
  } as unknown as ObjectStorageService;
  let service: ProfilesService;

  beforeEach(() => {
    jest.clearAllMocks();
    putMock.mockResolvedValue(undefined);
    deleteMock.mockResolvedValue(undefined);
    createCompanyFollowMock.mockResolvedValue({ count: 1 });
    deleteCompanyFollowMock.mockResolvedValue({ count: 1 });
    service = new ProfilesService(repository, storage, config);
  });

  it('lists only followed companies using a safe client-facing projection', async () => {
    listCompanyFollowsMock.mockResolvedValue([
      {
        createdAt: new Date('2026-11-01T00:00:00Z'),
        organization: {
          id: 'org-1',
          name: 'Acme',
          logoUrl: '/logo.png',
          industry: 'Tech',
          countryCode: 'VN',
        },
        clientProfile: null,
      },
      {
        createdAt: new Date('2026-11-02T00:00:00Z'),
        organization: null,
        clientProfile: {
          id: 'client-1',
          companyName: 'Studio',
          logoUrl: null,
          location: 'Hà Nội',
        },
      },
    ]);
    await expect(service.listFollowedCompanies('user-1')).resolves.toEqual([
      {
        scope: 'organization',
        companyId: 'org-1',
        name: 'Acme',
        logoUrl: '/logo.png',
        industry: 'Tech',
        location: 'Việt Nam',
        followedAt: new Date('2026-11-01T00:00:00Z'),
      },
      {
        scope: 'client',
        companyId: 'client-1',
        name: 'Studio',
        logoUrl: null,
        industry: null,
        location: 'Hà Nội',
        followedAt: new Date('2026-11-02T00:00:00Z'),
      },
    ]);
  });

  it('follows an existing organization and uses a stable target for duplicate-safe storage', async () => {
    resolveCompanyFollowTargetMock.mockResolvedValue({
      organizationId: 'org-1',
      clientProfileId: null,
    });
    await expect(
      service.followCompany('user-1', 'organization', 'org-1'),
    ).resolves.toEqual({ following: true });
    expect(createCompanyFollowMock).toHaveBeenCalledWith('user-1', {
      organizationId: 'org-1',
      clientProfileId: null,
    });
  });

  it('rejects invalid scopes and unknown companies without creating a follow', async () => {
    await expect(
      service.followCompany('user-1', 'job', 'org-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    resolveCompanyFollowTargetMock.mockResolvedValue(null);
    await expect(
      service.followCompany('user-1', 'organization', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(createCompanyFollowMock).not.toHaveBeenCalled();
  });

  it('unfollows idempotently for the authenticated user only', async () => {
    resolveCompanyFollowTargetMock.mockResolvedValue({
      organizationId: null,
      clientProfileId: 'client-1',
    });
    await expect(
      service.unfollowCompany('user-1', 'client', 'client-1'),
    ).resolves.toEqual({ following: false });
    expect(deleteCompanyFollowMock).toHaveBeenCalledWith('user-1', {
      organizationId: null,
      clientProfileId: 'client-1',
    });
  });

  it('returns not found when the public-profile query excludes the account', async () => {
    findPublicFreelancerMock.mockResolvedValue(null);

    await expect(
      service.getPublicFreelancer('freelancer-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findPublicReviewsMock).not.toHaveBeenCalled();
  });

  it('returns a public freelancer projection with only reviews supplied by the visibility query', async () => {
    const publicProfile = {
      id: 'freelancer-1',
      user: {
        id: 'user-1',
        displayName: 'Candidate',
        email: 'private@example.test',
        wallet: { balance: 9000 },
      },
      headline: 'Frontend developer',
      bio: 'Builds web applications.',
      location: 'Hồ Chí Minh City',
      hourlyRate: '45.00',
      avatarUrl: null,
      skills: [],
      portfolio: [],
      workExperience: [],
      education: [],
      credentials: [],
      resumes: [{ fileName: 'private-resume.pdf' }],
    };
    const visibleReviews = [
      {
        contractId: 'contract-1',
        rating: 4,
        comment: 'Good work.',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        reviewer: { displayName: 'Client A' },
      },
      {
        contractId: 'contract-2',
        rating: 5,
        comment: 'Great work.',
        createdAt: new Date('2026-02-01T00:00:00Z'),
        reviewer: { displayName: 'Client B' },
      },
    ];
    findPublicFreelancerMock.mockResolvedValue(publicProfile);
    findPublicReviewsMock.mockResolvedValue(visibleReviews);

    const result = await service.getPublicFreelancer('freelancer-1');

    expect(result).toEqual({
      id: 'freelancer-1',
      displayName: 'Candidate',
      headline: 'Frontend developer',
      bio: 'Builds web applications.',
      location: 'Hồ Chí Minh City',
      hourlyRate: '45.00',
      avatarUrl: null,
      skills: [],
      portfolio: [],
      workExperience: [],
      education: [],
      credentials: [],
      rating: 4.5,
      reviewCount: 2,
      reviews: visibleReviews,
    });
    expect(findPublicFreelancerMock).toHaveBeenCalledWith('freelancer-1');
    expect(findPublicReviewsMock).toHaveBeenCalledWith('user-1');
    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('wallet');
    expect(result).not.toHaveProperty('resumes');
  });

  it('returns the organization logo in the client profile for the settings preview', async () => {
    findByUserIdMock.mockResolvedValue({
      id: 'user-1',
      client: {
        id: '11111111-1111-4111-8111-111111111111',
        logoUrl: null,
        organization: { logoUrl: 'https://logo.test/current.png' },
      },
    });

    const profile = await service.getMyProfile('user-1');

    expect(profile?.client?.logoUrl).toBe('https://logo.test/current.png');
    expect(profile?.client).not.toHaveProperty('organization');
  });

  it('stores a verified image and persists a public URL for a standalone company', async () => {
    findClientLogoTargetMock.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      logoUrl: null,
      organizationId: null,
      organization: null,
    });
    updateClientCompanyLogoMock.mockResolvedValue(true);
    const file = { buffer: png } as Express.Multer.File;

    const result = await service.uploadCompanyLogo('user-1', file);

    expect(result.logoUrl).toMatch(
      /^http:\/\/localhost:3000\/api\/v1\/profiles\/companies\/logo\/client\/11111111-1111-4111-8111-111111111111\/[0-9a-f-]{36}\.png$/i,
    );
    expect(putMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /^company-logos\/client\/11111111-1111-4111-8111-111111111111/,
      ),
      png,
      'image/png',
    );
    expect(updateClientCompanyLogoMock).toHaveBeenCalledWith(
      'user-1',
      null,
      result.logoUrl,
    );
  });

  it('replaces a linked organization logo and removes its previous stored image', async () => {
    const organizationId = '22222222-2222-4222-8222-222222222222';
    const oldLogoUrl = `http://localhost:3000/api/v1/profiles/companies/logo/organization/${organizationId}/33333333-3333-4333-8333-333333333333.png`;
    findClientLogoTargetMock.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      logoUrl: null,
      organizationId,
      organization: { id: organizationId, logoUrl: oldLogoUrl },
    });
    updateClientCompanyLogoMock.mockResolvedValue(true);

    const result = await service.uploadCompanyLogo('user-1', {
      buffer: png,
    } as Express.Multer.File);

    expect(result.logoUrl).toContain(`/organization/${organizationId}/`);
    expect(updateClientCompanyLogoMock).toHaveBeenCalledWith(
      'user-1',
      oldLogoUrl,
      result.logoUrl,
    );
    expect(deleteMock).toHaveBeenCalledWith(
      `company-logos/organization/${organizationId}/33333333-3333-4333-8333-333333333333.png`,
    );
  });

  it('rejects file contents that are not a supported image', async () => {
    await expect(
      service.uploadCompanyLogo('user-1', {
        buffer: Buffer.from('not an image'),
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findClientLogoTargetMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it('rejects an oversized logo before writing to object storage', async () => {
    await expect(
      service.uploadCompanyLogo('user-1', {
        buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(putMock).not.toHaveBeenCalled();
  });

  it('stores the signed-in user photo and makes its public URL current', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    findUserAvatarMock.mockResolvedValue({ avatarUrl: null });
    updateUserAvatarMock.mockResolvedValue({ count: 1 });

    const result = await service.uploadAvatar(userId, {
      buffer: png,
    } as Express.Multer.File);

    expect(result.avatarUrl).toMatch(
      new RegExp(
        `^http://localhost:3000/api/v1/profiles/avatars/${userId}/[0-9a-f-]{36}\\.png$`,
        'i',
      ),
    );
    expect(putMock).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^user-avatars/${userId}/`)),
      png,
      'image/png',
    );
    expect(updateUserAvatarMock).toHaveBeenCalledWith(
      userId,
      null,
      result.avatarUrl,
    );
  });

  it('cleans a newly uploaded user photo if a concurrent replacement wins', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    findUserAvatarMock.mockResolvedValue({ avatarUrl: null });
    updateUserAvatarMock.mockResolvedValue({ count: 0 });

    await expect(
      service.uploadAvatar(userId, { buffer: png } as Express.Multer.File),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(deleteMock).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^user-avatars/${userId}/`)),
    );
  });

  it('serves only the photo currently referenced by its user account', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const filename = '00000000-0000-4000-8000-000000000002.png';
    hasCurrentUserAvatarMock.mockResolvedValue(false);
    await expect(
      service.getUserAvatar(userId, filename),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(getMock).not.toHaveBeenCalled();

    hasCurrentUserAvatarMock.mockResolvedValue(true);
    getMock.mockResolvedValue({ buffer: png, contentType: 'image/png' });
    await expect(service.getUserAvatar(userId, filename)).resolves.toEqual({
      buffer: png,
      contentType: 'image/png',
    });
    expect(getMock).toHaveBeenCalledWith(`user-avatars/${userId}/${filename}`);
  });

  it('saves normalized job recommendation settings with consent disabled by default', async () => {
    saveJobPreferencesMock.mockImplementation(
      (_userId: string, preferences: Prisma.InputJsonValue) =>
        Promise.resolve({ jobPreferences: preferences }),
    );
    const preferences = await service.updateJobPreferences('user-1', {
      desiredPosition: '  Designer  ',
      workLocation: ' Hà Nội ',
      skills: [' Figma ', 'Figma', 'Research'],
    });

    expect(preferences).toMatchObject({
      desiredPosition: 'Designer',
      workLocation: 'Hà Nội',
      skills: ['Figma', 'Research'],
      flexibleLocations: false,
      personalizedRecommendationsConsent: false,
      experience: 'ANY',
      salaryBand: 'ANY',
      employmentType: 'ANY',
    });
    expect(saveJobPreferencesMock).toHaveBeenCalledWith('user-1', preferences);
  });

  it('requires an existing client profile and cleans up storage on a concurrent update', async () => {
    findClientLogoTargetMock.mockResolvedValue(null);
    await expect(
      service.uploadCompanyLogo('user-1', {
        buffer: png,
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(ForbiddenException);

    findClientLogoTargetMock.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      logoUrl: null,
      organizationId: null,
      organization: null,
    });
    updateClientCompanyLogoMock.mockResolvedValue(false);
    await expect(
      service.uploadCompanyLogo('user-1', {
        buffer: png,
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('serves only the current stored logo with its verified content type', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const filename = '00000000-0000-4000-8000-000000000002.png';
    hasCurrentCompanyLogoMock.mockResolvedValue(true);
    getMock.mockResolvedValue({
      buffer: png,
      contentType: 'image/png',
    });

    await expect(
      service.getCompanyLogo('client', id, filename),
    ).resolves.toEqual({
      buffer: png,
      contentType: 'image/png',
    });
    expect(getMock).toHaveBeenCalledWith(
      `company-logos/client/${id}/${filename}`,
    );

    hasCurrentCompanyLogoMock.mockResolvedValue(false);
    await expect(
      service.getCompanyLogo('client', id, filename),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('normalizes profile experience and rejects invalid date transitions', async () => {
    createWorkExperienceMock.mockResolvedValue({ id: 'experience-1' });
    await service.createWorkExperience('user-1', {
      title: '  Engineer  ',
      companyName: '  Acme  ',
      startedOn: '2024-01-01',
      isCurrent: true,
    });
    expect(createWorkExperienceMock).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        title: 'Engineer',
        companyName: 'Acme',
        isCurrent: true,
        endedOn: null,
      }),
    );

    await expect(
      service.createWorkExperience('user-1', {
        title: 'Engineer',
        companyName: 'Acme',
        startedOn: '2024-01-01',
        endedOn: '2023-01-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.createWorkExperience('user-1', {
        title: 'Engineer',
        companyName: 'Acme',
        startedOn: '2024-01-01',
        endedOn: '2025-01-01',
        isCurrent: true,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not delete another user’s profile records when ownership does not match', async () => {
    deleteWorkExperienceMock.mockResolvedValue({ count: 0 });
    await expect(
      service.deleteWorkExperience('user-1', 'experience-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteWorkExperienceMock).toHaveBeenCalledWith(
      'user-1',
      'experience-2',
    );
    deleteEducationMock.mockResolvedValue({ count: 0 });
    await expect(
      service.deleteEducation('user-1', 'education-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteEducationMock).toHaveBeenCalledWith('user-1', 'education-2');
  });
});
