import {
  ConflictException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiTaskType } from '@prisma/client';
import { createHash } from 'node:crypto';
import { AiRepository } from '../repositories/ai.repository';
import { DeepSeekService } from './deepseek.service';
import {
  asJobPreferences,
  matchesJobPreferences,
  normalizeSkill,
  recommendationPreferences,
  validateRecommendations,
  type Recommendation,
} from './ai-helpers';

type TaskRunner = (
  userId: string,
  task: AiTaskType,
  inputSummary: string,
  action: () => Promise<unknown>,
) => Promise<{ result: unknown }>;
type ConsentGuard = (userId: string) => Promise<void>;

@Injectable()
export class AiRecommendationService {
  constructor(
    private readonly repository: AiRepository,
    private readonly deepSeek: DeepSeekService,
    private readonly run: TaskRunner,
    private readonly assertConsent: ConsentGuard,
  ) {}
  async recommendJobs(
    userId: string,
    locale: 'vi' | 'en' = 'vi',
    category: 'FREELANCE' | 'EMPLOYMENT' | 'ALL' = 'ALL',
  ) {
    const profile = await this.repository.findFreelancer(userId);
    const savedPreferences = asJobPreferences(profile.jobPreferences);
    const personalizedOptIn = Boolean(
      savedPreferences?.personalizedRecommendationsConsent === true &&
      savedPreferences.desiredPosition.trim().length >= 2 &&
      savedPreferences.workLocation.trim().length >= 2,
    );
    if (category !== 'ALL' && !personalizedOptIn) {
      throw new ConflictException(
        'Complete your job recommendation preferences and enable personalized recommendations first.',
      );
    }
    // Preserve existing broad AI career-tool consumers. Only the category-scoped
    // Jobs-tab feed requires explicit preference opt-in; legacy ALL requests use
    // profile skills unless the candidate has opted into saved preferences.
    const preferences = personalizedOptIn
      ? savedPreferences!
      : {
          desiredPosition: profile.headline ?? '',
          workLocation: 'Toàn quốc',
          personalizedRecommendationsConsent: false,
          flexibleLocations: true,
          skills: [],
          experience: 'ANY',
          salaryBand: 'ANY',
          industry: '',
          companyCountry: '',
          employmentType: 'ANY',
        };
    await this.assertConsent(userId);
    const candidateJobs = await this.repository.findOpenJobs(
      userId,
      profile.id,
      category,
    );
    const jobs = candidateJobs.filter((job) =>
      matchesJobPreferences(job, preferences, category),
    );
    if (!jobs.length)
      return {
        items: [],
        source: 'system',
        rationale:
          locale === 'en'
            ? 'No open jobs match this profile yet.'
            : 'Chưa có việc đang tuyển phù hợp với hồ sơ này.',
      };

    const catalog = jobs.map((job) => ({
      id: job.id,
      title: job.title,
      description: job.description.slice(0, 300),
      skills: job.skills.map((item) => item.skill.name),
      type: job.type,
      budgetMin: job.budgetMin,
      budgetMax: job.budgetMax,
    }));
    const byId = new Map(jobs.map((job) => [job.id, job]));
    const profileSkills = profile.skills.map((entry) => entry.skill.name);
    const normalizedProfileSkills = new Set(profileSkills.map(normalizeSkill));
    for (const skill of preferences.skills)
      normalizedProfileSkills.add(normalizeSkill(skill));
    const matchedSkillsFor = (job: (typeof jobs)[number]) => [
      ...new Set(
        job.skills
          .map((entry) => entry.skill.name)
          .filter((skill) =>
            normalizedProfileSkills.has(normalizeSkill(skill)),
          ),
      ),
    ];
    const responseLanguage = locale === 'en' ? 'English' : 'Vietnamese';
    const cacheKey = createHash('sha256')
      .update(
        JSON.stringify({
          locale,
          category,
          preferences: recommendationPreferences(preferences),
          headline: profile.headline,
          bio: profile.bio,
          skills: profile.skills.map(({ skill, level }) => ({
            name: skill.name,
            level,
          })),
          jobs: jobs.map(({ id, updatedAt }) => [id, updatedAt.toISOString()]),
        }),
      )
      .digest('hex');
    const recentMatches = await this.repository.findRecentJobMatches(
      userId,
      new Date(Date.now() - 30 * 60 * 1000),
    );
    const cached = recentMatches
      .map(
        (recent) =>
          recent.originalResult as {
            cacheKey?: unknown;
            recommendations?: unknown;
            source?: unknown;
          } | null,
      )
      .find((result) => result?.cacheKey === cacheKey);
    if (
      cached?.cacheKey === cacheKey &&
      Array.isArray(cached.recommendations)
    ) {
      try {
        const recommendations = validateRecommendations(cached, byId);
        if (recommendations.length) {
          return {
            items: recommendations.slice(0, 6).flatMap((item) => {
              const job = byId.get(item.jobId);
              return job
                ? [
                    {
                      job,
                      score: item.score,
                      reason: item.reason,
                      matchedSkills: matchedSkillsFor(job),
                    },
                  ]
                : [];
            }),
            source: cached.source === 'deepseek' ? 'deepseek' : 'system',
            cached: true,
          };
        }
      } catch {
        // Ignore stale or malformed cached output and generate a fresh ranking.
      }
    }
    try {
      const analysis = await this.run(
        userId,
        AiTaskType.JOB_MATCH,
        `${jobs.length} open ${category.toLowerCase()} jobs`,
        async () => {
          const raw = await this.deepSeek.json<unknown>(
            `Rank the supplied real job records for this freelancer using the supplied job preferences. Respond in ${responseLanguage}. Return recommendations array of {jobId, score integer 0-100, reason}. Only use supplied jobId values. Use only supplied profile, preference, and job facts; do not invent qualifications or guarantee hiring. Do not use protected characteristics such as gender to rank or exclude people.`,
            {
              jobPreferences: recommendationPreferences(preferences),
              profile: {
                headline: profile.headline,
                bio: profile.bio,
                skills: profile.skills.map((x) => x.skill.name),
              },
              jobs: catalog,
            },
          );
          const recommendations = validateRecommendations(raw, byId);
          return { recommendations, source: 'deepseek' as const, cacheKey };
        },
      );
      const saved = analysis.result as {
        recommendations: Recommendation[];
        source: string;
      };
      return {
        items: saved.recommendations.slice(0, 6).flatMap((item) => {
          const job = byId.get(item.jobId);
          return job
            ? [
                {
                  job,
                  score: item.score,
                  reason: item.reason,
                  matchedSkills: matchedSkillsFor(job),
                },
              ]
            : [];
        }),
        source: saved.source,
      };
    } catch (error) {
      if (
        !(error instanceof ServiceUnavailableException) &&
        !(error instanceof HttpException && error.getStatus() === 429)
      )
        throw error;
      const items = jobs
        .map((job) => {
          const skills = job.skills.map((entry) => entry.skill.name);
          const matching = matchedSkillsFor(job);
          const roleTerms = normalizeSkill(preferences.desiredPosition)
            .split(/[^a-z0-9]+/)
            .filter((term) => term.length >= 3);
          const titleTerms = new Set(
            normalizeSkill(job.title)
              .split(/[^a-z0-9]+/)
              .filter(Boolean),
          );
          const matchedRoleTerms = roleTerms.filter((term) =>
            titleTerms.has(term),
          ).length;
          const skillScore = skills.length
            ? Math.round((matching.length / skills.length) * 80)
            : 0;
          const roleScore = roleTerms.length
            ? Math.round((matchedRoleTerms / roleTerms.length) * 20)
            : 0;
          const score = Math.min(100, skillScore + roleScore);
          const reason = matching.length
            ? locale === 'en'
              ? `Matches your skills: ${matching.join(', ')}${matchedRoleTerms ? ' and your target role' : ''}.`
              : `Khớp kỹ năng: ${matching.join(', ')}${matchedRoleTerms ? ' và vị trí mong muốn' : ''}.`
            : matchedRoleTerms
              ? locale === 'en'
                ? 'Matches your target role.'
                : 'Khớp với vị trí bạn mong muốn.'
              : locale === 'en'
                ? 'This open role may help you build relevant experience.'
                : 'Vị trí đang tuyển này có thể giúp bạn tích lũy kinh nghiệm liên quan.';
          return {
            job,
            score,
            reason,
          };
        })
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.job.createdAt.getTime() - a.job.createdAt.getTime(),
        )
        .slice(0, 6);
      return {
        items,
        source: 'system',
        rationale:
          locale === 'en'
            ? 'DeepSeek is unavailable or the daily AI quota is exhausted; jobs were ranked using profile skills.'
            : 'DeepSeek hiện không khả dụng hoặc đã hết lượt trong ngày; việc làm được xếp theo kỹ năng trong hồ sơ.',
      };
    }
  }}
