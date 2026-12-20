import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountClosureStatus,
  AccountMode,
  AccountStatus,
  CompanyVerificationStatus,
  JobStatus,
  LearningPathSource,
  LearningPathStatus,
  LedgerStatus,
  PaymentStatus,
  Prisma,
  ReportStatus,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  AdminCompanyStatusDto,
  AdminDateRangeDto,
  AdminJobFiltersDto,
  AdminListQueryDto,
  AdminReasonDto,
  CreateLearningPathDto,
  CreateLearningResourceDto,
  CreateOccupationDto,
  CreateSkillAliasDto,
  CreateSkillDto,
  ModerateJobDto,
  UpdateAdminAccountStatusDto,
  UpdateOccupationSkillsDto,
  UpdateAdminReportDto,
  UpdateLearningPathDto,
  UpdateLearningResourceDto,
  UpdateOccupationDto,
  UpdateSkillDto,
  VerifyCompanyDto,
  LearningPathStepDto,
} from './admin.dto';
import { AdminServiceBase, type Page } from './admin.service-base';

@Injectable()
export class AdminCatalogService extends AdminServiceBase {
  constructor(db: PrismaService) { super(db); }

  async skills(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const isActive =
      query.status === 'ACTIVE'
        ? true
        : query.status === 'INACTIVE'
          ? false
          : undefined;
    const q = query.q?.trim();
    const where: Prisma.SkillWhereInput = {
      ...(isActive !== undefined ? { isActive } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              {
                aliases: {
                  some: { alias: { contains: q, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.skill.findMany({
        where,
        include: {
          aliases: { select: { id: true, alias: true, locale: true } },
          _count: {
            select: {
              freelancerSkills: true,
              jobSkills: true,
              occupationSkills: true,
              learningSteps: true,
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.skill.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async createSkill(userId: string, dto: CreateSkillDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const skill = await tx.skill.create({ data: { name: dto.name.trim() } });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'SKILL_CREATED',
        entityType: 'Skill',
        entityId: skill.id,
        reason: dto.reason,
        after: { name: skill.name, isActive: skill.isActive },
      });
      return skill;
    });
  }

  async updateSkill(userId: string, id: string, dto: UpdateSkillDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.skill.findUnique({
        where: { id },
        select: { id: true, name: true, isActive: true },
      });
      if (!before) throw new NotFoundException('Skill not found.');
      if (dto.isActive === undefined && dto.name === undefined)
        throw new BadRequestException('Provide a skill update.');
      const updated = await tx.skill.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'SKILL_UPDATED',
        entityType: 'Skill',
        entityId: id,
        reason: dto.reason,
        before: { name: before.name, isActive: before.isActive },
        after: { name: updated.name, isActive: updated.isActive },
      });
      return updated;
    });
  }

  async createSkillAlias(userId: string, id: string, dto: CreateSkillAliasDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const skill = await tx.skill.findUnique({
        where: { id },
        select: { id: true, name: true },
      });
      if (!skill) throw new NotFoundException('Skill not found.');
      const alias = dto.alias.trim();
      const normalizedAlias = this.normalizeAlias(alias);
      const created = await tx.skillAlias.create({
        data: {
          skillId: id,
          alias,
          normalizedAlias,
          locale: dto.locale?.trim() || null,
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'SKILL_ALIAS_CREATED',
        entityType: 'SkillAlias',
        entityId: created.id,
        reason: dto.reason,
        after: { skillId: id, alias, locale: created.locale },
      });
      return created;
    });
  }

  async deleteSkillAlias(
    userId: string,
    skillId: string,
    aliasId: string,
    dto: AdminReasonDto,
  ) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const alias = await tx.skillAlias.findFirst({
        where: { id: aliasId, skillId },
        select: { id: true, skillId: true, alias: true, locale: true },
      });
      if (!alias) throw new NotFoundException('Skill alias not found.');
      await tx.skillAlias.delete({ where: { id: aliasId } });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'SKILL_ALIAS_REMOVED',
        entityType: 'SkillAlias',
        entityId: aliasId,
        reason: dto.reason,
        before: {
          skillId: alias.skillId,
          alias: alias.alias,
          locale: alias.locale,
        },
      });
      return { id: alias.id, removed: true };
    });
  }

  async occupations(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const isActive =
      query.status === 'ACTIVE'
        ? true
        : query.status === 'INACTIVE'
          ? false
          : undefined;
    const q = query.q?.trim();
    const where: Prisma.OccupationWhereInput = {
      ...(isActive !== undefined ? { isActive } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              {
                labels: {
                  some: { name: { contains: q, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.occupation.findMany({
        where,
        include: {
          labels: true,
          skills: {
            include: {
              skill: { select: { id: true, name: true, isActive: true } },
            },
          },
          _count: { select: { learningPaths: true, careerGoals: true } },
        },
        orderBy: { code: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.occupation.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async createOccupation(userId: string, dto: CreateOccupationDto) {
    await this.assertAdmin(userId);
    if (!dto.labels.length)
      throw new BadRequestException(
        'Add at least one localized occupation label.',
      );
    return this.db.$transaction(async (tx) => {
      const occupation = await tx.occupation.create({
        data: {
          code: dto.code.trim(),
          slug: dto.slug.trim(),
          category: dto.category?.trim() || null,
          labels: {
            create: dto.labels.map((label) => ({
              locale: label.locale.trim(),
              name: label.name.trim(),
              description: label.description?.trim() || null,
            })),
          },
        },
        include: { labels: true },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'OCCUPATION_CREATED',
        entityType: 'Occupation',
        entityId: occupation.id,
        reason: dto.reason,
        after: { code: occupation.code, slug: occupation.slug },
      });
      return occupation;
    });
  }

  async updateOccupation(userId: string, id: string, dto: UpdateOccupationDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.occupation.findUnique({
        where: { id },
        select: { id: true, category: true, isActive: true },
      });
      if (!before) throw new NotFoundException('Occupation not found.');
      const updated = await tx.occupation.update({
        where: { id },
        data: {
          ...(dto.category !== undefined
            ? { category: dto.category?.trim() || null }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      for (const label of dto.labels ?? []) {
        await tx.occupationLabel.upsert({
          where: {
            occupationId_locale: {
              occupationId: id,
              locale: label.locale.trim(),
            },
          },
          create: {
            occupationId: id,
            locale: label.locale.trim(),
            name: label.name.trim(),
            description: label.description?.trim() || null,
          },
          update: {
            name: label.name.trim(),
            description: label.description?.trim() || null,
          },
        });
      }
      await this.audit(tx, {
        actorUserId: userId,
        action: 'OCCUPATION_UPDATED',
        entityType: 'Occupation',
        entityId: id,
        reason: dto.reason,
        before: { category: before.category, isActive: before.isActive },
        after: {
          category: updated.category,
          isActive: updated.isActive,
          labelsUpdated: dto.labels?.length ?? 0,
        },
      });
      return tx.occupation.findUniqueOrThrow({
        where: { id },
        include: { labels: true },
      });
    });
  }

  async updateOccupationSkills(
    userId: string,
    id: string,
    dto: UpdateOccupationSkillsDto,
  ) {
    await this.assertAdmin(userId);
    const skillIds = [...new Set(dto.skills.map((item) => item.skillId))];
    if (skillIds.length !== dto.skills.length)
      throw new BadRequestException('Each skill can only appear once.');
    return this.db.$transaction(async (tx) => {
      const occupation = await tx.occupation.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!occupation) throw new NotFoundException('Occupation not found.');
      const activeCount = await tx.skill.count({
        where: { id: { in: skillIds }, isActive: true },
      });
      if (activeCount !== skillIds.length)
        throw new BadRequestException(
          'All mapped skills must exist and be active.',
        );
      const before = await tx.occupationSkill.findMany({
        where: { occupationId: id },
        select: {
          skillId: true,
          targetLevel: true,
          importance: true,
          isRequired: true,
        },
      });
      if (!skillIds.length)
        await tx.occupationSkill.deleteMany({ where: { occupationId: id } });
      else
        await tx.occupationSkill.deleteMany({
          where: { occupationId: id, skillId: { notIn: skillIds } },
        });
      for (const item of dto.skills) {
        await tx.occupationSkill.upsert({
          where: {
            occupationId_skillId: { occupationId: id, skillId: item.skillId },
          },
          create: {
            occupationId: id,
            skillId: item.skillId,
            targetLevel: item.targetLevel,
            importance: item.importance,
            isRequired: item.isRequired,
          },
          update: {
            targetLevel: item.targetLevel,
            importance: item.importance,
            isRequired: item.isRequired,
          },
        });
      }
      await this.audit(tx, {
        actorUserId: userId,
        action: 'OCCUPATION_SKILLS_UPDATED',
        entityType: 'Occupation',
        entityId: id,
        reason: dto.reason,
        before,
        after: dto.skills as unknown as Prisma.InputJsonValue,
      });
      return tx.occupationSkill.findMany({
        where: { occupationId: id },
        include: { skill: { select: { id: true, name: true } } },
        orderBy: { skill: { name: 'asc' } },
      });
    });
  }

  async learningPaths(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const status = this.enumFilter(
      query.status,
      Object.values(LearningPathStatus),
    );
    const q = query.q?.trim();
    const where: Prisma.LearningPathWhereInput = {
      source: LearningPathSource.CURATED,
      ...(status ? { status: status as LearningPathStatus } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.learningPath.findMany({
        where,
        include: {
          targetOccupation: { include: { labels: true } },
          steps: {
            orderBy: { position: 'asc' },
            include: {
              skill: { select: { id: true, name: true } },
              resource: {
                select: {
                  id: true,
                  title: true,
                  canonicalUrl: true,
                  isActive: true,
                },
              },
            },
          },
          _count: { select: { enrollments: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.learningPath.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async updateLearningPath(
    userId: string,
    id: string,
    dto: UpdateLearningPathDto,
  ) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.learningPath.findUnique({
        where: { id },
        select: {
          id: true,
          source: true,
          status: true,
          title: true,
          description: true,
          targetOccupationId: true,
        },
      });
      if (!before) throw new NotFoundException('Learning path not found.');
      if (before.source !== LearningPathSource.CURATED)
        throw new ForbiddenException(
          'Only curated learning paths can be edited here.',
        );
      if (
        dto.status === undefined &&
        dto.title === undefined &&
        dto.description === undefined &&
        dto.targetOccupationId === undefined &&
        dto.steps === undefined
      )
        throw new BadRequestException('Provide a learning path update.');
      if (dto.targetOccupationId) {
        const occupation = await tx.occupation.findFirst({
          where: { id: dto.targetOccupationId, isActive: true },
          select: { id: true },
        });
        if (!occupation)
          throw new BadRequestException(
            'Target occupation must exist and be active.',
          );
      }
      const beforeSteps = dto.steps
        ? await tx.learningPathStep.findMany({
            where: { learningPathId: id },
            select: {
              id: true,
              position: true,
              skillId: true,
              resourceId: true,
              title: true,
              objective: true,
              estimatedMinutes: true,
            },
          })
        : undefined;
      const updated = await tx.learningPath.update({
        where: { id },
        data: {
          ...(dto.status
            ? {
                status: dto.status,
                publishedAt:
                  dto.status === LearningPathStatus.PUBLISHED
                    ? new Date()
                    : undefined,
              }
            : {}),
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.targetOccupationId !== undefined
            ? { targetOccupationId: dto.targetOccupationId }
            : {}),
        },
      });
      if (dto.steps) await this.upsertCuratedPathSteps(tx, id, dto.steps);
      const afterSteps = dto.steps
        ? await tx.learningPathStep.findMany({
            where: { learningPathId: id },
            select: {
              id: true,
              position: true,
              skillId: true,
              resourceId: true,
              title: true,
              objective: true,
              estimatedMinutes: true,
            },
          })
        : undefined;
      await this.audit(tx, {
        actorUserId: userId,
        action: 'LEARNING_PATH_UPDATED',
        entityType: 'LearningPath',
        entityId: id,
        reason: dto.reason,
        before: {
          status: before.status,
          title: before.title,
          description: before.description,
          targetOccupationId: before.targetOccupationId,
          ...(beforeSteps
            ? { steps: beforeSteps as unknown as Prisma.InputJsonValue }
            : {}),
        },
        after: {
          status: updated.status,
          title: updated.title,
          description: updated.description,
          targetOccupationId: updated.targetOccupationId,
          ...(afterSteps
            ? { steps: afterSteps as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });
      return tx.learningPath.findUniqueOrThrow({
        where: { id },
        include: {
          steps: {
            orderBy: { position: 'asc' },
            include: {
              skill: { select: { id: true, name: true } },
              resource: {
                select: { id: true, title: true, canonicalUrl: true },
              },
            },
          },
        },
      });
    });
  }

  async createLearningPath(userId: string, dto: CreateLearningPathDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      if (dto.targetOccupationId) {
        const occupation = await tx.occupation.findFirst({
          where: { id: dto.targetOccupationId, isActive: true },
          select: { id: true },
        });
        if (!occupation)
          throw new BadRequestException(
            'Target occupation must exist and be active.',
          );
      }
      const path = await tx.learningPath.create({
        data: {
          slug: dto.slug.trim(),
          title: dto.title.trim(),
          description: dto.description?.trim() ?? '',
          targetOccupationId: dto.targetOccupationId ?? null,
          createdByUserId: userId,
          source: LearningPathSource.CURATED,
          status: dto.status,
          publishedAt:
            dto.status === LearningPathStatus.PUBLISHED ? new Date() : null,
        },
      });
      if (dto.steps?.length)
        await this.upsertCuratedPathSteps(tx, path.id, dto.steps);
      const created = await tx.learningPath.findUniqueOrThrow({
        where: { id: path.id },
        include: {
          steps: {
            orderBy: { position: 'asc' },
            include: {
              skill: { select: { id: true, name: true } },
              resource: {
                select: { id: true, title: true, canonicalUrl: true },
              },
            },
          },
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'LEARNING_PATH_CREATED',
        entityType: 'LearningPath',
        entityId: created.id,
        reason: dto.reason,
        after: {
          slug: created.slug,
          title: created.title,
          status: created.status,
          targetOccupationId: created.targetOccupationId,
          steps: created.steps.map(
            ({ id, position, skillId, resourceId, title }) => ({
              id,
              position,
              skillId,
              resourceId,
              title,
            }),
          ),
        },
      });
      return created;
    });
  }

  async createLearningResource(userId: string, dto: CreateLearningResourceDto) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const resource = await tx.learningResource.create({
        data: {
          provider: dto.provider.trim(),
          resourceType: dto.resourceType,
          title: dto.title.trim(),
          canonicalUrl: dto.canonicalUrl.trim(),
          languageCode: dto.languageCode?.trim() || 'vi',
          description: dto.description?.trim() ?? '',
          isFree: dto.isFree ?? true,
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'LEARNING_RESOURCE_CREATED',
        entityType: 'LearningResource',
        entityId: resource.id,
        reason: dto.reason,
        after: {
          provider: resource.provider,
          resourceType: resource.resourceType,
          title: resource.title,
          canonicalUrlHost: this.canonicalHost(resource.canonicalUrl),
          isFree: resource.isFree,
        },
      });
      return resource;
    });
  }

  private async upsertCuratedPathSteps(
    tx: Prisma.TransactionClient,
    pathId: string,
    steps: LearningPathStepDto[],
  ) {
    const positions = steps.map((step) => step.position);
    if (new Set(positions).size !== positions.length)
      throw new BadRequestException(
        'Learning path step positions must be unique.',
      );
    const skillIds = [...new Set(steps.map((step) => step.skillId))];
    const activeSkills = await tx.skill.count({
      where: { id: { in: skillIds }, isActive: true },
    });
    if (activeSkills !== skillIds.length)
      throw new BadRequestException(
        'All learning path skills must exist and be active.',
      );
    const resourceIds = [
      ...new Set(
        steps.flatMap((step) => (step.resourceId ? [step.resourceId] : [])),
      ),
    ];
    if (resourceIds.length) {
      const activeResources = await tx.learningResource.count({
        where: { id: { in: resourceIds }, isActive: true },
      });
      if (activeResources !== resourceIds.length)
        throw new BadRequestException(
          'All learning path resources must exist and be active.',
        );
    }
    for (const step of steps) {
      if (step.id) {
        const existing = await tx.learningPathStep.findUnique({
          where: { id: step.id },
          select: { id: true, learningPathId: true },
        });
        if (!existing || existing.learningPathId !== pathId)
          throw new BadRequestException(
            'A learning path step does not belong to this path.',
          );
        await tx.learningPathStep.update({
          where: { id: step.id },
          data: {
            position: step.position,
            skillId: step.skillId,
            resourceId: step.resourceId ?? null,
            title: step.title.trim(),
            objective: step.objective?.trim() ?? '',
            estimatedMinutes: step.estimatedMinutes ?? null,
          },
        });
      } else {
        const position = { learningPathId: pathId, position: step.position };
        await tx.learningPathStep.upsert({
          where: { learningPathId_position: position },
          create: {
            learningPathId: pathId,
            position: step.position,
            skillId: step.skillId,
            resourceId: step.resourceId ?? null,
            title: step.title.trim(),
            objective: step.objective?.trim() ?? '',
            estimatedMinutes: step.estimatedMinutes ?? null,
          },
          update: {
            skillId: step.skillId,
            resourceId: step.resourceId ?? null,
            title: step.title.trim(),
            objective: step.objective?.trim() ?? '',
            estimatedMinutes: step.estimatedMinutes ?? null,
          },
        });
      }
    }
  }

  async learningResources(
    userId: string,
    query: AdminListQueryDto,
  ): Promise<Page<unknown>> {
    await this.assertAdmin(userId);
    const active =
      query.status === 'ACTIVE'
        ? true
        : query.status === 'INACTIVE'
          ? false
          : undefined;
    const q = query.q?.trim();
    const where: Prisma.LearningResourceWhereInput = {
      ...(active !== undefined ? { isActive: active } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { provider: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.learningResource.findMany({
        where,
        select: {
          id: true,
          provider: true,
          resourceType: true,
          title: true,
          canonicalUrl: true,
          languageCode: true,
          isFree: true,
          description: true,
          price: true,
          currency: true,
          isActive: true,
          sourceCheckedAt: true,
          updatedAt: true,
          _count: { select: { steps: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.learningResource.count({ where }),
    ]);
    return this.page(items, query, total);
  }

  async updateLearningResource(
    userId: string,
    id: string,
    dto: UpdateLearningResourceDto,
  ) {
    await this.assertAdmin(userId);
    return this.db.$transaction(async (tx) => {
      const before = await tx.learningResource.findUnique({
        where: { id },
        select: {
          id: true,
          isActive: true,
          title: true,
          canonicalUrl: true,
          description: true,
          languageCode: true,
          isFree: true,
        },
      });
      if (!before) throw new NotFoundException('Learning resource not found.');
      const updated = await tx.learningResource.update({
        where: { id },
        data: {
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.resourceType ? { resourceType: dto.resourceType } : {}),
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.canonicalUrl
            ? { canonicalUrl: dto.canonicalUrl.trim() }
            : {}),
          ...(dto.languageCode !== undefined
            ? { languageCode: dto.languageCode.trim() }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.isFree !== undefined ? { isFree: dto.isFree } : {}),
        },
      });
      await this.audit(tx, {
        actorUserId: userId,
        action: 'LEARNING_RESOURCE_UPDATED',
        entityType: 'LearningResource',
        entityId: id,
        reason: dto.reason,
        before: {
          isActive: before.isActive,
          title: before.title,
          canonicalUrlHost: this.canonicalHost(before.canonicalUrl),
          languageCode: before.languageCode,
          isFree: before.isFree,
        },
        after: {
          isActive: updated.isActive,
          title: updated.title,
          canonicalUrlHost: this.canonicalHost(updated.canonicalUrl),
          languageCode: updated.languageCode,
          isFree: updated.isFree,
        },
      });
      return updated;
    });
  }
}
