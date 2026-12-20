import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { ProfileDto } from '../dto/profiles.dto';

@Injectable()
export class ProfilesRepository {
  constructor(private readonly db: PrismaService) {}

  findByUserId(userId: string) {
    return this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        activeMode: true,
        isAdmin: true,
        freelancer: {
          include: {
            skills: { include: { skill: true } },
            resumes: { select: { id: true, fileName: true, createdAt: true } },
            workExperience: {
              orderBy: [{ isCurrent: 'desc' }, { startedOn: 'desc' }],
            },
            education: {
              orderBy: [{ endedOn: 'desc' }, { startedOn: 'desc' }],
            },
            credentials: { orderBy: { issuedOn: 'desc' } },
            portfolio: { orderBy: { sortOrder: 'asc' } },
          },
        },
        client: {
          include: { organization: { select: { logoUrl: true } } },
        },
        wallet: { select: { balance: true, currency: true } },
      },
    });
  }

  async upsertFreelancer(
    userId: string,
    dto: ProfileDto,
    skillNames: string[],
  ) {
    const inactive = await this.db.skill.findMany({
      where: { name: { in: skillNames }, isActive: false },
      select: { name: true },
    });
    if (inactive.length)
      throw new BadRequestException(
        `These skills are no longer available: ${inactive.map((skill) => skill.name).join(', ')}.`,
      );
    return this.db.freelancerProfile.upsert({
      where: { userId },
      create: {
        userId,
        headline: dto.headline,
        bio: dto.bio,
        location: dto.location,
        languages:
          dto.languages?.map((value) => value.trim()).filter(Boolean) ?? [],
        hourlyRate: dto.hourlyRate,
        skills: {
          create: skillNames.map((name) => ({
            skill: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
      update: {
        headline: dto.headline,
        bio: dto.bio,
        location: dto.location,
        hourlyRate: dto.hourlyRate,
        ...(dto.languages !== undefined
          ? {
              languages: dto.languages
                .map((value) => value.trim())
                .filter(Boolean),
            }
          : {}),
        ...(dto.skills
          ? {
              skills: {
                deleteMany: {},
                create: skillNames.map((name) => ({
                  skill: {
                    connectOrCreate: { where: { name }, create: { name } },
                  },
                })),
              },
            }
          : {}),
      },
      include: { skills: { include: { skill: true } } },
    });
  }

  upsertClient(userId: string, dto: ProfileDto) {
    return this.db.clientProfile.upsert({
      where: { userId },
      create: {
        userId,
        companyName: dto.companyName ?? '',
        description: dto.bio ?? '',
        website: dto.website,
        location: dto.location,
        verificationStatus: 'UNVERIFIED',
      },
      update: {
        companyName: dto.companyName,
        description: dto.bio,
        website: dto.website,
        location: dto.location,
        ...(dto.companyName !== undefined ||
        dto.website !== undefined ||
        dto.location !== undefined
          ? { verificationStatus: 'UNVERIFIED' as const }
          : {}),
      },
    });
  }

  async requestClientVerification(userId: string) {
    const current = await this.db.clientProfile.findUnique({
      where: { userId },
      select: { id: true, verificationStatus: true },
    });
    if (!current) return null;
    if (
      current.verificationStatus === 'VERIFIED' ||
      current.verificationStatus === 'PENDING'
    )
      return current;

    await this.db.clientProfile.updateMany({
      where: { id: current.id, verificationStatus: current.verificationStatus },
      data: { verificationStatus: 'PENDING' },
    });
    return this.db.clientProfile.findUnique({
      where: { id: current.id },
      select: { id: true, verificationStatus: true },
    });
  }

  createWorkExperience(
    userId: string,
    data: Prisma.WorkExperienceCreateWithoutProfileInput,
  ) {
    return this.db.workExperience.create({
      data: { ...data, profile: { connect: { userId } } },
    });
  }

  deleteWorkExperience(userId: string, id: string) {
    return this.db.workExperience.deleteMany({
      where: { id, profile: { userId } },
    });
  }

  createEducation(
    userId: string,
    data: Prisma.EducationCreateWithoutProfileInput,
  ) {
    return this.db.education.create({
      data: { ...data, profile: { connect: { userId } } },
    });
  }

  deleteEducation(userId: string, id: string) {
    return this.db.education.deleteMany({ where: { id, profile: { userId } } });
  }

  createCredential(
    userId: string,
    data: Prisma.CredentialCreateWithoutProfileInput,
  ) {
    return this.db.credential.create({
      data: { ...data, profile: { connect: { userId } } },
    });
  }

  deleteCredential(userId: string, id: string) {
    return this.db.credential.deleteMany({
      where: { id, profile: { userId } },
    });
  }

  findClientLogoTarget(userId: string) {
    return this.db.clientProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        logoUrl: true,
        organizationId: true,
        organization: { select: { id: true, logoUrl: true } },
      },
    });
  }

  findUserAvatar(userId: string) {
    return this.db.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
  }

  updateUserAvatar(
    userId: string,
    previousUrl: string | null,
    avatarUrl: string,
  ) {
    return this.db.user.updateMany({
      where: { id: userId, avatarUrl: previousUrl },
      data: { avatarUrl },
    });
  }

  async hasCurrentUserAvatar(userId: string, avatarUrl: string) {
    return Boolean(
      await this.db.user.findFirst({
        where: { id: userId, avatarUrl },
        select: { id: true },
      }),
    );
  }

  getJobPreferences(userId: string) {
    return this.db.freelancerProfile.findUnique({
      where: { userId },
      select: { jobPreferences: true },
    });
  }

  async saveJobPreferences(userId: string, preferences: Prisma.InputJsonValue) {
    return this.db.freelancerProfile.upsert({
      where: { userId },
      create: { userId, jobPreferences: preferences },
      update: { jobPreferences: preferences },
      select: { jobPreferences: true },
    });
  }

  resolveCompanyFollowTarget(scope: string, id: string) {
    if (scope === 'organization') {
      return this.db.organization
        .findUnique({
          where: { id },
          select: { id: true },
        })
        .then((row) =>
          row ? { organizationId: row.id, clientProfileId: null } : null,
        );
    }
    if (scope === 'client') {
      return this.db.clientProfile
        .findUnique({
          where: { id },
          select: { id: true, organizationId: true },
        })
        .then((row) =>
          row
            ? row.organizationId
              ? { organizationId: row.organizationId, clientProfileId: null }
              : { organizationId: null, clientProfileId: row.id }
            : null,
        );
    }
    return Promise.resolve(null);
  }

  listCompanyFollows(userId: string) {
    return this.db.companyFollow.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            industry: true,
            countryCode: true,
          },
        },
        clientProfile: {
          select: {
            id: true,
            companyName: true,
            logoUrl: true,
            location: true,
            verificationStatus: true,
          },
        },
      },
    });
  }

  createCompanyFollow(
    userId: string,
    target: { organizationId: string | null; clientProfileId: string | null },
  ) {
    return this.db.companyFollow.createMany({
      data: [{ userId, ...target }],
      skipDuplicates: true,
    });
  }

  deleteCompanyFollow(
    userId: string,
    target: { organizationId: string | null; clientProfileId: string | null },
  ) {
    return this.db.companyFollow.deleteMany({
      where: { userId, ...target },
    });
  }

  async updateClientCompanyLogo(
    userId: string,
    previousLogoUrl: string | null,
    nextLogoUrl: string,
  ) {
    const client = await this.db.clientProfile.findUnique({
      where: { userId },
      select: { id: true, organizationId: true },
    });
    if (!client) return false;
    const result = client.organizationId
      ? await this.db.organization.updateMany({
          where: {
            id: client.organizationId,
            logoUrl: previousLogoUrl,
            clientProfiles: { some: { userId } },
          },
          data: { logoUrl: nextLogoUrl },
        })
      : await this.db.clientProfile.updateMany({
          where: { id: client.id, userId, logoUrl: previousLogoUrl },
          data: { logoUrl: nextLogoUrl },
        });
    return result.count === 1;
  }

  async hasCurrentCompanyLogo(
    scope: 'organization' | 'client',
    id: string,
    logoUrl: string,
  ) {
    if (scope === 'organization') {
      return Boolean(
        await this.db.organization.findFirst({
          where: { id, logoUrl },
          select: { id: true },
        }),
      );
    }
    return Boolean(
      await this.db.clientProfile.findFirst({
        where: { id, logoUrl },
        select: { id: true },
      }),
    );
  }

  async findPublicFreelancer(profileId: string) {
    return this.db.freelancerProfile.findFirst({
      where: { id: profileId, user: { accountStatus: 'ACTIVE' } },
      select: {
        id: true,
        headline: true,
        bio: true,
        location: true,
        hourlyRate: true,
        avatarUrl: true,
        skills: { select: { level: true, skill: { select: { name: true } } } },
        portfolio: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            title: true,
            description: true,
            url: true,
            skills: true,
            createdAt: true,
          },
        },
        workExperience: {
          orderBy: [{ isCurrent: 'desc' }, { startedOn: 'desc' }],
          select: {
            id: true,
            title: true,
            companyName: true,
            location: true,
            experienceType: true,
            description: true,
            startedOn: true,
            endedOn: true,
            isCurrent: true,
          },
        },
        education: {
          orderBy: [{ endedOn: 'desc' }, { startedOn: 'desc' }],
          select: {
            id: true,
            institution: true,
            degree: true,
            fieldOfStudy: true,
            description: true,
            startedOn: true,
            endedOn: true,
            status: true,
          },
        },
        credentials: {
          orderBy: { issuedOn: 'desc' },
          select: {
            id: true,
            name: true,
            issuer: true,
            credentialUrl: true,
            issuedOn: true,
            expiresOn: true,
            verificationStatus: true,
            verifiedAt: true,
          },
        },
        user: {
          select: {
            id: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });
  }

  async findPublicCompany(identifier: string, employmentOnly = false) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        identifier,
      );
    const openJobWhere = {
      status: 'OPEN' as const,
      ...(employmentOnly
        ? { category: 'EMPLOYMENT' as const, currency: 'VND' }
        : {}),
    };
    const jobsSelect = {
      where: openJobWhere,
      orderBy: [
        { publishedAt: { sort: 'desc' as const, nulls: 'last' as const } },
        { createdAt: 'desc' as const },
      ],
      take: 10,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        employmentType: true,
        type: true,
        budgetMin: true,
        budgetMax: true,
        salaryMin: true,
        salaryMax: true,
        currency: true,
        location: true,
        isRemote: true,
        publishedAt: true,
        createdAt: true,
        skills: { select: { skill: { select: { name: true } } } },
        locations: {
          select: {
            countryCode: true,
            region: true,
            city: true,
            workArrangement: true,
          },
        },
      },
    };

    const organizationFilters: Prisma.OrganizationWhereInput[] = [
      { slug: identifier },
      ...(isUuid ? [{ id: identifier }] : []),
    ];
    const organization = await this.db.organization.findFirst({
      where: {
        AND: [
          { OR: organizationFilters },
          {
            OR: [
              { verificationStatus: 'VERIFIED' },
              { jobs: { some: openJobWhere } },
            ],
          },
        ],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        website: true,
        logoUrl: true,
        industry: true,
        sizeBand: true,
        countryCode: true,
        verificationStatus: true,
        clientProfiles: {
          select: { location: true },
          take: 1,
        },
        jobs: jobsSelect,
      },
    });
    if (organization) {
      const { clientProfiles, ...publicOrganization } = organization;
      return {
        ...publicOrganization,
        location: clientProfiles[0]?.location ?? null,
      };
    }
    if (!isUuid) return null;

    const client = await this.db.clientProfile.findFirst({
      where: {
        id: identifier,
        OR: [
          { verificationStatus: 'VERIFIED' },
          { jobs: { some: openJobWhere } },
        ],
      },
      select: {
        id: true,
        companyName: true,
        description: true,
        website: true,
        logoUrl: true,
        location: true,
        verificationStatus: true,
        user: { select: { displayName: true } },
        jobs: jobsSelect,
      },
    });
    if (!client) return null;
    const { user, ...publicClient } = client;
    return {
      ...publicClient,
      slug: client.id,
      name: client.companyName.trim() || user.displayName,
      logoUrl: client.logoUrl,
      industry: null,
      sizeBand: null,
      countryCode: null,
    };
  }

  async listPublicCompanies(employmentOnly = false) {
    const openJobWhere: Prisma.JobWhereInput = {
      status: 'OPEN',
      ...(employmentOnly
        ? { category: 'EMPLOYMENT', currency: 'VND' }
        : {}),
    };
    const visibility: Prisma.OrganizationWhereInput = {
      OR: [
        { verificationStatus: 'VERIFIED' },
        { jobs: { some: openJobWhere } },
      ],
    };
    const [organizations, clients] = await this.db.$transaction([
      this.db.organization.findMany({
        where: visibility,
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true,
          industry: true,
          verificationStatus: true,
          clientProfiles: {
            select: { location: true },
            orderBy: { createdAt: 'asc' },
            take: 1,
          },
          _count: { select: { jobs: { where: openJobWhere } } },
        },
      }),
      this.db.clientProfile.findMany({
        where: {
          organizationId: null,
          OR: [
            { verificationStatus: 'VERIFIED' },
            { jobs: { some: openJobWhere } },
          ],
        },
        select: {
          id: true,
          companyName: true,
          logoUrl: true,
          location: true,
          verificationStatus: true,
          user: { select: { displayName: true } },
          _count: { select: { jobs: { where: openJobWhere } } },
        },
      }),
    ]);

    return [
      ...organizations.map((company) => ({
        id: company.id,
        scope: 'organization' as const,
        slug: company.slug,
        name: company.name,
        logoUrl: company.logoUrl,
        industry: company.industry,
        location: company.clientProfiles[0]?.location ?? null,
        verificationStatus: company.verificationStatus,
        openJobCount: company._count.jobs,
      })),
      ...clients.map((company) => ({
        id: company.id,
        scope: 'client' as const,
        slug: company.id,
        name: company.companyName.trim() || company.user.displayName,
        logoUrl: company.logoUrl,
        industry: null,
        location: company.location,
        verificationStatus: company.verificationStatus,
        openJobCount: company._count.jobs,
      })),
    ].sort((first, second) => first.name.localeCompare(second.name, 'vi'));
  }

  findPublicReviews(userId: string) {
    const reviewThreshold = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    return this.db.review.findMany({
      where: {
        subjectUserId: userId,
        OR: [
          { createdAt: { lte: reviewThreshold } },
          {
            contract: {
              reviews: { some: { reviewerUserId: { not: userId } } },
            },
          },
        ],
      },
      select: {
        contractId: true,
        rating: true,
        comment: true,
        createdAt: true,
        reviewer: { select: { displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findFreelancerId(userId: string) {
    return this.db.freelancerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
  }

  listPortfolio(profileId: string) {
    return this.db.portfolioItem.findMany({
      where: { profileId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  createPortfolio(
    profileId: string,
    data: { title: string; description: string; url: string; skills: string[] },
  ) {
    return this.db.$transaction(async (tx) => {
      const current = await tx.portfolioItem.aggregate({
        where: { profileId },
        _max: { sortOrder: true },
      });
      return tx.portfolioItem.create({
        data: {
          profileId,
          sortOrder: (current._max.sortOrder ?? -1) + 1,
          ...data,
        },
      });
    });
  }

  async updatePortfolio(
    userId: string,
    itemId: string,
    data: {
      title?: string;
      description?: string;
      url?: string;
      skills?: string[];
    },
  ) {
    const updated = await this.db.portfolioItem.updateMany({
      where: { id: itemId, profile: { userId } },
      data,
    });
    if (!updated.count) return null;
    return this.db.portfolioItem.findUnique({ where: { id: itemId } });
  }

  deletePortfolio(userId: string, itemId: string) {
    return this.db.portfolioItem.deleteMany({
      where: { id: itemId, profile: { userId } },
    });
  }
}
