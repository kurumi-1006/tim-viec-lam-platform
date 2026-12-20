import { isMobileApiSurface } from '../../../../../src/common/api-surface-context';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { WorkExperienceType } from '@prisma/client';
import { ProfilesRepository } from '../repositories/profiles.repository';
import { ObjectStorageService } from '../../ai/services/object-storage.service';
import type { ProfileDto } from '../dto/profiles.dto';
import type {
  PortfolioItemDto,
  UpdatePortfolioItemDto,
} from '../dto/profiles.dto';
import type { JobPreferencesDto } from '../dto/profiles.dto';
import type {
  WorkExperienceDto,
  EducationDto,
  CredentialDto,
} from '../dto/profiles.dto';

@Injectable()
export class ProfilesService {
  constructor(
    private readonly profiles: ProfilesRepository,
    private readonly storage: ObjectStorageService,
    private readonly config: ConfigService,
  ) {}

  getMyProfile(userId: string) {
    return this.profiles.findByUserId(userId).then((profile) => {
      if (!profile?.client) return profile;
      const { organization, ...client } = profile.client;
      return {
        ...profile,
        client: {
          ...client,
          logoUrl: organization?.logoUrl ?? client.logoUrl,
        },
      };
    });
  }

  updateFreelancer(userId: string, dto: ProfileDto) {
    const skillNames = [
      ...new Set((dto.skills ?? []).map((name) => name.trim()).filter(Boolean)),
    ];
    return this.profiles.upsertFreelancer(userId, dto, skillNames);
  }

  updateClient(userId: string, dto: ProfileDto) {
    return this.profiles.upsertClient(userId, dto);
  }

  async requestClientVerification(userId: string) {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile?.client)
      throw new NotFoundException('Company profile not found.');
    if (profile.activeMode !== 'CLIENT')
      throw new ForbiddenException(
        'Switch to employer mode before requesting company verification.',
      );
    if (!profile.emailVerifiedAt)
      throw new ForbiddenException(
        'Verify your account email before submitting a company review request.',
      );
    if (
      profile.client.companyName.trim().length < 2 ||
      !profile.client.website ||
      !profile.client.location?.trim()
    )
      throw new BadRequestException(
        'Complete the company name, website, and location before requesting a review.',
      );
    const result = await this.profiles.requestClientVerification(userId);
    if (!result) throw new NotFoundException('Company profile not found.');
    return result;
  }

  async createWorkExperience(userId: string, dto: WorkExperienceDto) {
    const start = new Date(dto.startedOn);
    const end = dto.endedOn ? new Date(dto.endedOn) : null;
    const isCurrent = dto.isCurrent ?? false;
    if (end && end < start)
      throw new BadRequestException('End date must follow start date.');
    if (isCurrent && end)
      throw new BadRequestException(
        'Current employment cannot have an end date.',
      );
    return this.profiles.createWorkExperience(userId, {
      title: dto.title.trim(),
      companyName: dto.companyName.trim(),
      startedOn: start,
      endedOn: isCurrent ? null : end,
      isCurrent,
      description: dto.description?.trim() ?? '',
      experienceType:
        (dto.experienceType as WorkExperienceType | undefined) ??
        WorkExperienceType.FULL_TIME,
    });
  }

  async deleteWorkExperience(userId: string, id: string) {
    const result = await this.profiles.deleteWorkExperience(userId, id);
    if (!result.count)
      throw new NotFoundException('Work experience not found.');
    return { removed: true };
  }

  async createEducation(userId: string, dto: EducationDto) {
    const start = dto.startedOn ? new Date(dto.startedOn) : null;
    const end = dto.endedOn ? new Date(dto.endedOn) : null;
    if (start && end && end < start)
      throw new BadRequestException('End date must follow start date.');
    return this.profiles.createEducation(userId, {
      institution: dto.institution.trim(),
      degree: dto.degree?.trim() || null,
      fieldOfStudy: dto.fieldOfStudy?.trim() || null,
      startedOn: start,
      endedOn: end,
      description: dto.description?.trim() ?? '',
    });
  }

  async deleteEducation(userId: string, id: string) {
    const result = await this.profiles.deleteEducation(userId, id);
    if (!result.count)
      throw new NotFoundException('Education record not found.');
    return { removed: true };
  }

  createCredential(userId: string, dto: CredentialDto) {
    return this.profiles.createCredential(userId, {
      name: dto.name.trim(),
      issuer: dto.issuer.trim(),
      credentialCode: dto.credentialCode?.trim() || null,
      credentialUrl: dto.credentialUrl?.trim() || null,
      issuedOn: dto.issuedOn ? new Date(dto.issuedOn) : null,
    });
  }

  async deleteCredential(userId: string, id: string) {
    const result = await this.profiles.deleteCredential(userId, id);
    if (!result.count) throw new NotFoundException('Credential not found.');
    return { removed: true };
  }

  async uploadCompanyLogo(userId: string, file?: Express.Multer.File) {
    if (!file?.buffer?.length || file.buffer.length > 2 * 1024 * 1024)
      throw new BadRequestException('Company logo must be at most 2 MB.');
    const image = detectCompanyLogo(file.buffer);
    if (!image)
      throw new BadRequestException(
        'Company logo must be a valid PNG, JPEG, or WebP image.',
      );

    const client = await this.profiles.findClientLogoTarget(userId);
    if (!client)
      throw new ForbiddenException(
        'Save an employer profile before adding a company logo.',
      );
    const scope = client.organizationId ? 'organization' : 'client';
    if (scope === 'organization' && !client.organization)
      throw new ConflictException('The linked organization no longer exists.');
    const targetId = client.organization?.id ?? client.id;
    const previousLogoUrl = client.organizationId
      ? (client.organization?.logoUrl ?? null)
      : client.logoUrl;
    const filename = `${randomUUID()}.${image.extension}`;
    const objectKey = `company-logos/${scope}/${targetId}/${filename}`;
    const logoUrl = this.buildCompanyLogoUrl(scope, targetId, filename);

    await this.storage.put(objectKey, file.buffer, image.contentType);
    let updated: boolean;
    try {
      updated = await this.profiles.updateClientCompanyLogo(
        userId,
        previousLogoUrl,
        logoUrl,
      );
    } catch (error) {
      await this.storage.delete(objectKey).catch(() => undefined);
      throw error;
    }
    if (!updated) {
      await this.storage.delete(objectKey).catch(() => undefined);
      throw new ConflictException(
        'The company profile changed while the logo was uploading. Try again.',
      );
    }

    const previousObjectKey = this.companyLogoObjectKey(previousLogoUrl);
    if (previousObjectKey)
      await this.storage.delete(previousObjectKey).catch(() => undefined);
    return { logoUrl };
  }

  async uploadAvatar(userId: string, file?: Express.Multer.File) {
    if (!file?.buffer?.length || file.buffer.length > 2 * 1024 * 1024)
      throw new BadRequestException('Profile photo must be at most 2 MB.');
    const image = detectCompanyLogo(file.buffer);
    if (!image)
      throw new BadRequestException(
        'Profile photo must be a valid PNG, JPEG, or WebP image.',
      );

    const user = await this.profiles.findUserAvatar(userId);
    if (!user) throw new NotFoundException('Account not found.');
    const filename = `${randomUUID()}.${image.extension}`;
    const objectKey = `user-avatars/${userId}/${filename}`;
    const avatarUrl = this.buildUserAvatarUrl(userId, filename);
    await this.storage.put(objectKey, file.buffer, image.contentType);
    let updated: number;
    try {
      updated = (
        await this.profiles.updateUserAvatar(userId, user.avatarUrl, avatarUrl)
      ).count;
    } catch (error) {
      await this.storage.delete(objectKey).catch(() => undefined);
      throw error;
    }
    if (!updated) {
      await this.storage.delete(objectKey).catch(() => undefined);
      throw new ConflictException(
        'The account photo changed while uploading. Try again.',
      );
    }
    const previousObjectKey = this.userAvatarObjectKey(user.avatarUrl);
    if (previousObjectKey)
      await this.storage.delete(previousObjectKey).catch(() => undefined);
    return { avatarUrl };
  }

  async getUserAvatar(
    userId: string,
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    if (
      !/^[0-9a-f-]{36}$/i.test(userId) ||
      !/^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(filename)
    )
      throw new NotFoundException('Profile photo not found.');
    const publicUrl = this.buildUserAvatarUrl(userId, filename);
    if (!(await this.profiles.hasCurrentUserAvatar(userId, publicUrl)))
      throw new NotFoundException('Profile photo not found.');
    try {
      const image = await this.storage.get(
        `user-avatars/${userId}/${filename}`,
      );
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(image.contentType)
      )
        throw new NotFoundException('Profile photo not found.');
      return image;
    } catch (error) {
      const storageError = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      if (
        storageError.name === 'NoSuchKey' ||
        storageError.$metadata?.httpStatusCode === 404
      )
        throw new NotFoundException('Profile photo not found.');
      throw error;
    }
  }

  async getJobPreferences(userId: string) {
    const row = await this.profiles.getJobPreferences(userId);
    return row?.jobPreferences ?? null;
  }

  async updateJobPreferences(userId: string, dto: JobPreferencesDto) {
    const desiredPosition = dto.desiredPosition.trim();
    const workLocation = dto.workLocation.trim();
    if (desiredPosition.length < 2 || workLocation.length < 2)
      throw new BadRequestException(
        'Desired position and work location are required.',
      );
    const skills = [
      ...new Set((dto.skills ?? []).map((item) => item.trim()).filter(Boolean)),
    ].slice(0, 30);
    const preferences = {
      gender: dto.gender ?? null,
      desiredPosition,
      skills,
      experience: dto.experience ?? 'ANY',
      salaryBand: dto.salaryBand ?? 'ANY',
      workLocation,
      flexibleLocations: dto.flexibleLocations ?? false,
      industry: dto.industry?.trim() ?? '',
      companyCountry: dto.companyCountry?.trim() ?? '',
      employmentType: dto.employmentType ?? 'ANY',
      personalizedRecommendationsConsent:
        dto.personalizedRecommendationsConsent ?? false,
    };
    return (await this.profiles.saveJobPreferences(userId, preferences))
      .jobPreferences;
  }

  async listFollowedCompanies(userId: string) {
    const rows = await this.profiles.listCompanyFollows(userId);
    return rows
      .map((row) => {
        const organization = row.organization;
        const client = row.clientProfile;
        return {
          scope: organization ? 'organization' : 'client',
          companyId: organization?.id ?? client?.id,
          name: organization?.name ?? client?.companyName ?? 'Doanh nghiệp',
          logoUrl: organization?.logoUrl ?? client?.logoUrl ?? null,
          industry: organization?.industry ?? null,
          location:
            organization?.countryCode === 'VN'
              ? 'Việt Nam'
              : (organization?.countryCode ?? client?.location ?? null),
          followedAt: row.createdAt,
        };
      })
      .filter((row) => Boolean(row.companyId));
  }

  async followCompany(userId: string, scope: string, companyId: string) {
    if (scope !== 'organization' && scope !== 'client')
      throw new BadRequestException(
        'Company scope must be organization or client.',
      );
    const target = await this.profiles.resolveCompanyFollowTarget(
      scope,
      companyId,
    );
    if (!target) throw new NotFoundException('Company not found.');
    await this.profiles.createCompanyFollow(userId, target);
    return { following: true };
  }

  async unfollowCompany(userId: string, scope: string, companyId: string) {
    if (scope !== 'organization' && scope !== 'client')
      throw new BadRequestException(
        'Company scope must be organization or client.',
      );
    const target = await this.profiles.resolveCompanyFollowTarget(
      scope,
      companyId,
    );
    if (!target) throw new NotFoundException('Company not found.');
    await this.profiles.deleteCompanyFollow(userId, target);
    return { following: false };
  }

  async getCompanyLogo(
    scope: string,
    id: string,
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    if (
      (scope !== 'organization' && scope !== 'client') ||
      !/^[0-9a-f-]{36}$/i.test(id) ||
      !/^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(filename)
    ) {
      throw new NotFoundException('Company logo not found.');
    }
    const publicUrl = this.buildCompanyLogoUrl(scope, id, filename);
    if (!(await this.profiles.hasCurrentCompanyLogo(scope, id, publicUrl)))
      throw new NotFoundException('Company logo not found.');

    const objectKey = `company-logos/${scope}/${id}/${filename}`;
    try {
      const image = await this.storage.get(objectKey);
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(image.contentType)
      )
        throw new NotFoundException('Company logo not found.');
      return image;
    } catch (error) {
      const storageError = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      if (
        storageError.name === 'NoSuchKey' ||
        storageError.$metadata?.httpStatusCode === 404
      ) {
        throw new NotFoundException('Company logo not found.');
      }
      throw error;
    }
  }

  async getPublicFreelancer(profileId: string) {
    const profile = await this.profiles.findPublicFreelancer(profileId);
    if (!profile) throw new NotFoundException();
    const reviews = await this.profiles.findPublicReviews(profile.user.id);
    const rating = reviews.length
      ? Math.round(
          (reviews.reduce((sum, review) => sum + review.rating, 0) /
            reviews.length) *
            100,
        ) / 100
      : null;
    return {
      id: profile.id,
      displayName: profile.user.displayName,
      headline: profile.headline,
      bio: profile.bio,
      location: profile.location,
      hourlyRate: profile.hourlyRate,
      avatarUrl: profile.user.avatarUrl ?? profile.avatarUrl,
      skills: profile.skills,
      portfolio: profile.portfolio,
      workExperience: profile.workExperience,
      education: profile.education,
      credentials: profile.credentials,
      rating,
      reviewCount: reviews.length,
      reviews,
    };
  }

  async getPublicCompany(identifier: string) {
    const company = await this.profiles.findPublicCompany(
      identifier,
      isMobileApiSurface(),
    );
    if (!company) throw new NotFoundException();
    return company;
  }

  listPublicCompanies() {
    return this.profiles.listPublicCompanies(
      isMobileApiSurface(),
    );
  }

  async listPortfolio(userId: string) {
    const profile = await this.profiles.findFreelancerId(userId);
    if (!profile)
      throw new ForbiddenException('A freelancer profile is required.');
    return this.profiles.listPortfolio(profile.id);
  }

  async createPortfolio(userId: string, dto: PortfolioItemDto) {
    const profile = await this.profiles.findFreelancerId(userId);
    if (!profile)
      throw new ForbiddenException('A freelancer profile is required.');
    return this.profiles.createPortfolio(profile.id, {
      title: dto.title.trim(),
      description: dto.description.trim(),
      url: dto.url,
      skills: [
        ...new Set(
          (dto.skills ?? []).map((skill) => skill.trim()).filter(Boolean),
        ),
      ],
    });
  }

  async updatePortfolio(
    userId: string,
    itemId: string,
    dto: UpdatePortfolioItemDto,
  ) {
    const result = await this.profiles.updatePortfolio(userId, itemId, {
      ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
      ...(dto.description !== undefined
        ? { description: dto.description.trim() }
        : {}),
      ...(dto.url !== undefined ? { url: dto.url } : {}),
      ...(dto.skills !== undefined
        ? {
            skills: [
              ...new Set(
                dto.skills.map((skill) => skill.trim()).filter(Boolean),
              ),
            ],
          }
        : {}),
    });
    if (!result) throw new NotFoundException();
    return result;
  }

  async deletePortfolio(userId: string, itemId: string) {
    const result = await this.profiles.deletePortfolio(userId, itemId);
    if (!result.count) throw new NotFoundException();
    return { deleted: true };
  }

  private buildCompanyLogoUrl(
    scope: 'organization' | 'client',
    id: string,
    filename: string,
  ) {
    const appUrl = this.config
      .get<string>('APP_URL', 'http://localhost:3000')
      .replace(/\/+$/, '');
    return `${appUrl}/api/v1/profiles/companies/logo/${scope}/${id}/${filename}`;
  }

  private buildUserAvatarUrl(userId: string, filename: string) {
    const appUrl = this.config
      .get<string>('APP_URL', 'http://localhost:3000')
      .replace(/\/+$/, '');
    return `${appUrl}/api/v1/profiles/avatars/${userId}/${filename}`;
  }

  private userAvatarObjectKey(avatarUrl: string | null) {
    if (!avatarUrl) return null;
    try {
      const pathname = new URL(avatarUrl).pathname;
      const match = pathname.match(
        /^\/api\/v1\/profiles\/avatars\/([0-9a-f-]{36})\/([0-9a-f-]{36}\.(?:png|jpg|webp))$/i,
      );
      return match ? `user-avatars/${match[1]}/${match[2]}` : null;
    } catch {
      return null;
    }
  }

  private companyLogoObjectKey(logoUrl: string | null) {
    if (!logoUrl) return null;
    try {
      const pathname = new URL(logoUrl).pathname;
      const match = pathname.match(
        /^\/api\/v1\/profiles\/companies\/logo\/(organization|client)\/([0-9a-f-]{36})\/([0-9a-f-]{36}\.(?:png|jpg|webp))$/i,
      );
      return match ? `company-logos/${match[1]}/${match[2]}/${match[3]}` : null;
    } catch {
      return null;
    }
  }
}

function detectCompanyLogo(buffer: Buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return { contentType: 'image/png', extension: 'png' };
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { contentType: 'image/jpeg', extension: 'jpg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { contentType: 'image/webp', extension: 'webp' };
  }
  return null;
}
