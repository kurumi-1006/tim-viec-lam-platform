import { isMobileApiSurface } from '../../../common/api-surface-context';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  JobCategory,
  JobStatus,
  Prisma,
  WorkArrangement,
} from '@prisma/client';
import { MarketplaceRepository } from '../repositories/marketplace.repository';
import type {
  CreateJobDto,
  JobSearchDto,
  SaveSearchDto,
  UpdateJobDto,
} from '../dto/marketplace.dto';

function normalizeLocationAlias(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Older listings may still store a province name that was merged in 2025.
const CURRENT_PROVINCE_LOCATION_TERMS: Record<string, string[]> = {
  'Hải Phòng': ['Hải Phòng', 'Hải Dương'],
  Huế: ['Huế', 'Thừa Thiên Huế'],
  'Đà Nẵng': ['Đà Nẵng', 'Quảng Nam'],
  'Cần Thơ': ['Cần Thơ', 'Hậu Giang', 'Sóc Trăng'],
  'Thành phố Hồ Chí Minh': [
    'Thành phố Hồ Chí Minh',
    'TP. Hồ Chí Minh',
    'TP Hồ Chí Minh',
    'Hồ Chí Minh',
    'Bình Dương',
    'Bà Rịa - Vũng Tàu',
    'Bà Rịa-Vũng Tàu',
  ],
  'An Giang': ['An Giang', 'Kiên Giang'],
  'Bắc Ninh': ['Bắc Ninh', 'Bắc Giang'],
  'Cà Mau': ['Cà Mau', 'Bạc Liêu'],
  'Đắk Lắk': ['Đắk Lắk', 'Phú Yên'],
  'Đồng Nai': ['Đồng Nai', 'Bình Phước'],
  'Đồng Tháp': ['Đồng Tháp', 'Tiền Giang'],
  'Gia Lai': ['Gia Lai', 'Bình Định'],
  'Hưng Yên': ['Hưng Yên', 'Thái Bình'],
  'Khánh Hòa': ['Khánh Hòa', 'Ninh Thuận'],
  'Lào Cai': ['Lào Cai', 'Yên Bái'],
  'Lâm Đồng': ['Lâm Đồng', 'Đắk Nông', 'Bình Thuận'],
  'Ninh Bình': ['Ninh Bình', 'Hà Nam', 'Nam Định'],
  'Phú Thọ': ['Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình'],
  'Quảng Ngãi': ['Quảng Ngãi', 'Kon Tum'],
  'Quảng Trị': ['Quảng Trị', 'Quảng Bình'],
  'Thái Nguyên': ['Thái Nguyên', 'Bắc Kạn'],
  'Tuyên Quang': ['Tuyên Quang', 'Hà Giang'],
  'Vĩnh Long': ['Vĩnh Long', 'Bến Tre', 'Trà Vinh'],
  'Tây Ninh': ['Tây Ninh', 'Long An'],
};

// Resolve both current province names and legacy names saved in older job records.
// The picker may send any alias returned from a listing, so matching only the
// canonical post-reorganization name would silently return an incomplete result.
const LOCATION_ALIAS_TERMS = new Map<string, string[]>();
for (const [province, aliases] of Object.entries(CURRENT_PROVINCE_LOCATION_TERMS)) {
  const terms = [...new Set([province, ...aliases])];
  for (const alias of terms) LOCATION_ALIAS_TERMS.set(normalizeLocationAlias(alias), terms);
}

function locationTermsForSearch(location: string) {
  return LOCATION_ALIAS_TERMS.get(normalizeLocationAlias(location)) ?? [location];
}

@Injectable()
export class MarketplaceService {
  constructor(private readonly repository: MarketplaceRepository) {}

  async listJobs(query: JobSearchDto) {
    if (isMobileApi())
      query = {
        ...query,
        category: JobCategory.EMPLOYMENT,
        currency: 'VND',
      };
    if (
      (query.experience || query.responseBadge) &&
      query.category !== JobCategory.EMPLOYMENT
    )
      throw new BadRequestException(
        'Experience and employer response filters only apply to employment listings.',
      );
    const normalizedSkill = query.skill
      ?.trim()
      .normalize('NFKC')
      .toLocaleLowerCase('en-US');
    const salaryRange: Prisma.JobWhereInput = {
      AND: [
        ...(query.amountMin !== undefined
          ? [
              {
                OR: [
                  { salaryMax: null },
                  { salaryMax: { gte: query.amountMin } },
                ],
              },
            ]
          : []),
        ...(query.amountMax !== undefined
          ? [
              {
                OR: [
                  { salaryMin: null },
                  { salaryMin: { lte: query.amountMax } },
                ],
              },
            ]
          : []),
      ],
    };
    const budgetRange: Prisma.JobWhereInput = {
      AND: [
        ...(query.amountMin !== undefined
          ? [
              {
                OR: [
                  { budgetMax: null },
                  { budgetMax: { gte: query.amountMin } },
                ],
              },
            ]
          : []),
        ...(query.amountMax !== undefined
          ? [
              {
                OR: [
                  { budgetMin: null },
                  { budgetMin: { lte: query.amountMax } },
                ],
              },
            ]
          : []),
      ],
    };
    const hasAmountRange =
      query.amountMin !== undefined || query.amountMax !== undefined;
    const amountRange: Prisma.JobWhereInput | undefined = !hasAmountRange
      ? undefined
      : query.category === JobCategory.EMPLOYMENT
        ? { category: JobCategory.EMPLOYMENT, ...salaryRange }
        : query.category === JobCategory.FREELANCE
          ? { category: JobCategory.FREELANCE, ...budgetRange }
          : {
              OR: [
                { category: JobCategory.EMPLOYMENT, ...salaryRange },
                { category: JobCategory.FREELANCE, ...budgetRange },
              ],
            };
    const where: Prisma.JobWhereInput = {
      status: JobStatus.OPEN,
      ...(query.type ? { type: query.type } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType } : {}),
      ...(query.experience ? this.experienceWhere(query.experience) : {}),
      ...(query.companyType === 'VERIFIED'
        ? {
            OR: [
              { organization: { is: { verificationStatus: 'VERIFIED' } } },
              {
                AND: [
                  { organizationId: null },
                  { client: { is: { verificationStatus: 'VERIFIED' } } },
                ],
              },
            ],
          }
        : {}),
      ...(query.currency ? { currency: query.currency } : {}),
      AND: [
        ...(query.q?.trim()
          ? [
              {
                OR: [
                  {
                    title: {
                      contains: query.q.trim(),
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    description: {
                      contains: query.q.trim(),
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    client: {
                      is: {
                        companyName: {
                          contains: query.q.trim(),
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                  },
                  {
                    organization: {
                      is: {
                        name: {
                          contains: query.q.trim(),
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                  },
                ],
              },
            ]
          : []),
        ...(normalizedSkill
          ? [
              {
                skills: {
                  some: {
                    skill: {
                      is: {
                        isActive: true,
                        OR: [
                          {
                            name: {
                              contains: query.skill?.trim(),
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            aliases: {
                              some: { normalizedAlias: normalizedSkill },
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              },
            ]
          : []),
        ...(query.isRemote !== undefined ? [{ isRemote: query.isRemote }] : []),
        ...(query.industry?.trim()
          ? [
              {
                organization: {
                  is: {
                    industry: {
                      contains: query.industry.trim(),
                      mode: 'insensitive' as const,
                    },
                  },
                },
              },
            ]
          : []),
        ...(query.workArrangement === WorkArrangement.REMOTE
          ? [
              {
                OR: [
                  { isRemote: true },
                  {
                    locations: {
                      some: { workArrangement: WorkArrangement.REMOTE },
                    },
                  },
                ],
              },
            ]
          : query.workArrangement
            ? [
                {
                  OR: [
                    {
                      locations: {
                        some: { workArrangement: query.workArrangement },
                      },
                    },
                    ...(query.workArrangement === WorkArrangement.ONSITE
                      ? [
                          {
                            AND: [
                              { isRemote: false },
                              { locations: { none: {} } },
                            ],
                          },
                        ]
                      : []),
                  ],
                },
              ]
            : []),
        ...(query.location?.trim()
          ? [
              {
                OR: locationTermsForSearch(query.location.trim()).flatMap((term) => [
                  {
                    location: {
                      contains: term,
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    locations: {
                      some: {
                        OR: [
                          {
                            city: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            region: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            countryCode: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                        ],
                      },
                    },
                  },
                ]),
              },
            ]
          : []),
        ...(amountRange ? [amountRange] : []),
        ...(query.budgetMin !== undefined
          ? [
              {
                OR: [
                  { budgetMax: null },
                  { budgetMax: { gte: query.budgetMin } },
                ],
              },
            ]
          : []),
        ...(query.budgetMax !== undefined
          ? [
              {
                OR: [
                  { budgetMin: null },
                  { budgetMin: { lte: query.budgetMax } },
                ],
              },
            ]
          : []),
        ...(query.salaryMin !== undefined
          ? [
              {
                OR: [
                  { salaryMax: null },
                  { salaryMax: { gte: query.salaryMin } },
                ],
              },
            ]
          : []),
        ...(query.salaryMax !== undefined
          ? [
              {
                OR: [
                  { salaryMin: null },
                  { salaryMin: { lte: query.salaryMax } },
                ],
              },
            ]
          : []),
      ],
    };
    if (query.responseBadge) {
      const minimumRate = query.responseBadge === 'OUTSTANDING' ? 90 : 80;
      const matchingJobIds =
        await this.repository.jobIdsWithResponseRateAtLeast(
          minimumRate,
          new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          2,
        );
      where.id = { in: matchingJobIds };
    }
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const { items, total } = await this.repository.listJobs(
      where,
      page,
      limit,
      query.sortOrder ?? 'newest',
    );
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  private experienceWhere(
    value: NonNullable<JobSearchDto['experience']>,
  ): Prisma.JobWhereInput {
    const ranges: Record<
      NonNullable<JobSearchDto['experience']>,
      Prisma.IntNullableFilter<'Job'>
    > = {
      NONE: { equals: 0 },
      UNDER_1: { gt: 0, lt: 12 },
      '1': { gte: 12, lt: 24 },
      '2': { gte: 24, lt: 36 },
      '3': { gte: 36, lt: 48 },
      '4': { gte: 48, lt: 60 },
      '5': { gte: 60, lt: 72 },
      OVER_5: { gte: 72 },
    };
    return {
      category: JobCategory.EMPLOYMENT,
      minExperienceMonths: ranges[value],
    };
  }

  jobSummary(featuredLimit: number) {
    return this.repository.jobSummary(featuredLimit, isMobileApi());
  }

  saveSearch(userId: string, dto: SaveSearchDto) {
    return this.repository.saveSearch(
      userId,
      isMobileApi()
        ? { ...dto, category: JobCategory.EMPLOYMENT, currency: 'VND' }
        : dto,
    );
  }

  listSavedSearches(userId: string) {
    return this.repository.listSavedSearches(userId, isMobileApi());
  }

  async listMine(userId: string, page = 1, limit = 20) {
    const { items, total } = await this.repository.listJobs(
      {
        client: { userId },
        ...(isMobileApi()
          ? { category: JobCategory.EMPLOYMENT, currency: 'VND' }
          : {}),
      },
      page,
      Math.min(limit, 100),
    );
    return {
      items,
      page,
      limit: Math.min(limit, 100),
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async createJob(userId: string, dto: CreateJobDto) {
    if (isMobileApi() && dto.category === JobCategory.FREELANCE)
      throw new BadRequestException(
        'Mobile supports employment listings only.',
      );
    const category =
      dto.category ??
      (isMobileApi() ? JobCategory.EMPLOYMENT : JobCategory.FREELANCE);
    const currency = (
      dto.currency ??
      (isMobileApi()
        ? 'VND'
        : category === JobCategory.EMPLOYMENT
          ? 'VND'
          : 'USD')
    ).toUpperCase();
    if (isMobileApi() && currency !== 'VND')
      throw new BadRequestException('Mobile employment listings use VND only.');
    this.validateCurrency(currency);
    if (category === JobCategory.FREELANCE && currency !== 'USD')
      throw new BadRequestException(
        'Freelance contracts currently use USD wallet escrow; employment listings use VND.',
      );
    if (category === JobCategory.EMPLOYMENT && !dto.employmentType)
      throw new BadRequestException('Choose an employment type.');
    this.validateExperienceRequirement(category, dto.minExperienceMonths);
    if (category === JobCategory.FREELANCE && dto.employmentType)
      throw new BadRequestException(
        'Employment type is only valid for employment listings.',
      );
    this.validateCategoryAmounts(category, dto);
    this.validateBudget(dto.budgetMin, dto.budgetMax);
    this.validateBudget(dto.salaryMin, dto.salaryMax);
    const client = await this.repository.findClient(userId);
    if (!client) throw new ForbiddenException('A client profile is required.');
    const skills = this.normalizeSkills(dto.skills);
    await this.repository.assertActiveSkills(skills);
    return this.repository.createJob({
      clientProfileId: client.id,
      organizationId: client.organizationId,
      title: dto.title.trim(),
      description: dto.description.trim(),
      type: dto.type,
      category,
      employmentType: dto.employmentType,
      minExperienceMonths: dto.minExperienceMonths,
      budgetMin: dto.budgetMin,
      budgetMax: dto.budgetMax,
      salaryMin: dto.salaryMin,
      salaryMax: dto.salaryMax,
      currency,
      location: dto.location?.trim(),
      isRemote: dto.isRemote ?? true,
      status: JobStatus.DRAFT,
      skills: {
        create: skills.map((name) => ({
          skill: { connectOrCreate: { where: { name }, create: { name } } },
        })),
      },
    });
  }

  async getJob(id: string) {
    const job = await this.repository.findJob(id);
    if (!job || job.status !== JobStatus.OPEN) throw new NotFoundException();
    if (
      isMobileApi() &&
      (job.category !== JobCategory.EMPLOYMENT ||
        job.currency.toUpperCase() !== 'VND')
    )
      throw new NotFoundException();
    return job;
  }

  async getMine(userId: string, id: string) {
    const job = await this.repository.findJobForOwner(id, userId);
    if (!job) throw new NotFoundException();
    if (
      isMobileApi() &&
      (job.category !== JobCategory.EMPLOYMENT ||
        job.currency.toUpperCase() !== 'VND')
    )
      throw new NotFoundException();
    return job;
  }

  async updateJob(userId: string, id: string, dto: UpdateJobDto) {
    const job = await this.repository.findJobForOwner(id, userId);
    if (!job) throw new NotFoundException();
    if (
      isMobileApi() &&
      (job.category !== JobCategory.EMPLOYMENT ||
        job.currency.toUpperCase() !== 'VND')
    )
      throw new NotFoundException();
    if (job.clientProfileId !== (await this.repository.findClient(userId))?.id)
      throw new ForbiddenException();
    if (dto.category !== undefined && dto.category !== job.category)
      throw new BadRequestException(
        'The opportunity type cannot be changed after creation.',
      );
    if (job.status !== JobStatus.DRAFT && job.status !== JobStatus.OPEN) {
      throw new BadRequestException('This job can no longer be edited.');
    }
    const category = job.category;
    const employmentType =
      dto.employmentType === undefined
        ? job.employmentType
        : dto.employmentType;
    if (category === JobCategory.EMPLOYMENT && !employmentType)
      throw new BadRequestException('Choose an employment type.');
    if (category === JobCategory.FREELANCE && dto.employmentType != null)
      throw new BadRequestException(
        'Employment type is only valid for employment listings.',
      );
    if (dto.minExperienceMonths !== undefined)
      this.validateExperienceRequirement(category, dto.minExperienceMonths);
    this.validateCategoryAmounts(category, dto);
    const currency = (dto.currency ?? job.currency).toUpperCase();
    if (isMobileApi() && currency !== 'VND')
      throw new BadRequestException('Mobile employment listings use VND only.');
    this.validateCurrency(currency);
    if (category === JobCategory.FREELANCE && currency !== 'USD')
      throw new BadRequestException(
        'Freelance contracts currently use USD wallet escrow; employment listings use VND.',
      );
    const min =
      dto.budgetMin ?? (job.budgetMin ? Number(job.budgetMin) : undefined);
    const max =
      dto.budgetMax ?? (job.budgetMax ? Number(job.budgetMax) : undefined);
    this.validateBudget(min, max);
    this.validateBudget(
      dto.salaryMin ?? (job.salaryMin ? Number(job.salaryMin) : undefined),
      dto.salaryMax ?? (job.salaryMax ? Number(job.salaryMax) : undefined),
    );
    const skills =
      dto.skills === undefined ? undefined : this.normalizeSkills(dto.skills);
    if (skills) await this.repository.assertActiveSkills(skills);
    const updated = await this.repository.updateJob(
      id,
      userId,
      {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.employmentType !== undefined
          ? { employmentType: dto.employmentType }
          : {}),
        ...(dto.minExperienceMonths !== undefined
          ? { minExperienceMonths: dto.minExperienceMonths }
          : {}),
        ...(dto.budgetMin !== undefined ? { budgetMin: dto.budgetMin } : {}),
        ...(dto.budgetMax !== undefined ? { budgetMax: dto.budgetMax } : {}),
        ...(dto.salaryMin !== undefined ? { salaryMin: dto.salaryMin } : {}),
        ...(dto.salaryMax !== undefined ? { salaryMax: dto.salaryMax } : {}),
        ...(dto.currency !== undefined
          ? { currency: dto.currency.toUpperCase() }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() }
          : {}),
        ...(dto.isRemote !== undefined ? { isRemote: dto.isRemote } : {}),
      },
      skills,
    );
    if (!updated)
      throw new ConflictException(
        'This opportunity changed while you were editing it. Reload and try again.',
      );
    return updated;
  }

  async publish(userId: string, id: string) {
    await this.assertMobileEmploymentJob(id, userId);
    const updated = await this.repository.transitionJob(
      id,
      userId,
      [JobStatus.DRAFT],
      JobStatus.OPEN,
      { publishedAt: new Date() },
    );
    if (!updated.count)
      throw new BadRequestException('Only a draft job can be published.');
    return this.getMine(userId, id);
  }

  async pause(userId: string, id: string) {
    await this.assertMobileEmploymentJob(id, userId);
    const updated = await this.repository.transitionJob(
      id,
      userId,
      [JobStatus.OPEN],
      JobStatus.PAUSED,
    );
    if (!updated.count)
      throw new BadRequestException('Only an open job can be paused.');
    return this.getMine(userId, id);
  }

  async resume(userId: string, id: string) {
    await this.assertMobileEmploymentJob(id, userId);
    const updated = await this.repository.transitionJob(
      id,
      userId,
      [JobStatus.PAUSED],
      JobStatus.OPEN,
    );
    if (!updated.count)
      throw new BadRequestException('Only a paused job can be resumed.');
    return this.getMine(userId, id);
  }

  async cancel(userId: string, id: string) {
    await this.assertMobileEmploymentJob(id, userId);
    const updated = await this.repository.cancelJob(id, userId);
    if (!updated.count)
      throw new BadRequestException('This job cannot be cancelled.');
    return this.getMine(userId, id);
  }

  private async assertMobileEmploymentJob(id: string, userId: string) {
    if (!isMobileApi()) return;
    const job = await this.repository.findJobForOwner(id, userId);
    if (
      !job ||
      job.category !== JobCategory.EMPLOYMENT ||
      job.currency.toUpperCase() !== 'VND'
    )
      throw new NotFoundException();
  }

  private validateBudget(min?: number, max?: number) {
    if (min !== undefined && max !== undefined && min > max) {
      throw new BadRequestException(
        'The minimum budget cannot exceed the maximum budget.',
      );
    }
  }

  private validateCategoryAmounts(
    category: JobCategory,
    amounts: {
      budgetMin?: number | null;
      budgetMax?: number | null;
      salaryMin?: number | null;
      salaryMax?: number | null;
    },
  ) {
    if (
      category === JobCategory.FREELANCE &&
      (amounts.salaryMin != null || amounts.salaryMax != null)
    ) {
      throw new BadRequestException(
        'Salary ranges are only valid for employment listings.',
      );
    }
    if (
      category === JobCategory.EMPLOYMENT &&
      (amounts.budgetMin != null || amounts.budgetMax != null)
    ) {
      throw new BadRequestException(
        'Project budgets are only valid for freelance listings.',
      );
    }
  }

  private validateExperienceRequirement(
    category: JobCategory,
    months?: number | null,
  ) {
    if (months == null) return;
    if (category !== JobCategory.EMPLOYMENT)
      throw new BadRequestException(
        'Required experience is only valid for employment listings.',
      );
    if (!Number.isInteger(months) || months < 0 || months > 720)
      throw new BadRequestException(
        'Required experience must be a whole number of months from 0 to 720.',
      );
  }

  private normalizeSkills(skills?: string[]) {
    return [
      ...new Set((skills ?? []).map((skill) => skill.trim()).filter(Boolean)),
    ];
  }

  private validateCurrency(currency: string) {
    if (!['VND', 'USD'].includes(currency))
      throw new BadRequestException('Currency must be VND or USD.');
  }
}

function isMobileApi() {
  return isMobileApiSurface();
}
