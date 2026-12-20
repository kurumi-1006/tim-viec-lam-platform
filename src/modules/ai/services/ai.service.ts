import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccountMode,
  AiChatFeedback,
  AiTaskStatus,
  AiTaskType,
  Prisma,
} from '@prisma/client';
import { AiRepository } from '../repositories/ai.repository';
import { DeepSeekService } from './deepseek.service';
import { AiChatService } from './ai-chat.service';
import { AiRecommendationService } from './ai-recommendation.service';
import { AiResumeService } from './ai-resume.service';
import { ObjectStorageService } from './object-storage.service';
import {
  invalidAiResult,
  object,
  validateAssistant,
  validateInterviewFeedback,
  validateInterviewQuestions,
  validateJobDraft,
  validateRecommendations,
  validateRoadmap,
  validateTaskResult,
  type RoadmapResult,
} from './ai-helpers';

@Injectable()
export class AiService {
  private readonly chat: AiChatService;
  private readonly recommendations: AiRecommendationService;
  private readonly resumes: AiResumeService;
  constructor(
    private readonly repository: AiRepository,
    private readonly storage: ObjectStorageService,
    private readonly deepSeek: DeepSeekService,
    private readonly config: ConfigService,
  ) {
    this.chat = new AiChatService(repository, deepSeek, config);
    this.recommendations = new AiRecommendationService(
      repository,
      deepSeek,
      this.run.bind(this),
      this.assertConsent.bind(this),
    );
    this.resumes = new AiResumeService(
      repository,
      storage,
      deepSeek,
      this.run.bind(this),
    );
  }

  /** Trả trạng thái đồng ý chỉ khi consent khớp đúng phiên bản chính sách hiện hành. */
  async getConsent(userId: string) {
    const consent = await this.repository.findConsent(userId);
    const requiredVersion = this.config.get<string>(
      'AI_CONSENT_VERSION',
      '2026-10-v1',
    );
    return {
      consented: Boolean(
        consent && !consent.revokedAt && consent.version === requiredVersion,
      ),
      version: consent?.version ?? null,
      requiredVersion,
      consentedAt: consent?.consentedAt ?? null,
      revokedAt: consent?.revokedAt ?? null,
    };
  }

  async setConsent(userId: string, consent: boolean) {
    if (!consent) {
      await this.repository.revokeConsent(userId);
      return { consented: false };
    }
    const version = this.config.get<string>('AI_CONSENT_VERSION', '2026-10-v1');
    const saved = await this.repository.saveConsent(userId, version);
    return {
      consented: true,
      version: saved.version,
      consentedAt: saved.consentedAt,
    };
  }

  async deletePersonalData(userId: string) { return this.resumes.deletePersonalData(userId); }
  async deleteResume(userId: string, resumeId: string) { return this.resumes.deleteResume(userId, resumeId); }
  async uploadResume(userId: string, file: Express.Multer.File) { return this.resumes.uploadResume(userId, file); }
  async analyzeCv(userId: string, resumeId: string, locale: 'vi' | 'en' = 'vi') {
    return this.resumes.analyzeCv(userId, resumeId, locale);
  }
  async assessSkills(userId: string, locale: 'vi' | 'en' = 'vi') {
    return this.resumes.assessSkills(userId, locale);
  }
  async recommendJobs(
    userId: string,
    locale: 'vi' | 'en' = 'vi',
    category: 'FREELANCE' | 'EMPLOYMENT' | 'ALL' = 'ALL',
  ) {
    return this.recommendations.recommendJobs(userId, locale, category);
  }
  async roadmap(userId: string, targetRole: string, locale: 'vi' | 'en' = 'vi') {
    const role = targetRole.trim().slice(0, 120);
    if (role.length < 2)
      throw new BadRequestException(
        'Target role must contain at least 2 characters.',
      );
    const profile = await this.repository.findFreelancer(userId);
    const analysis = await this.run(
      userId,
      AiTaskType.LEARNING_ROADMAP,
      role,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write all human-readable fields in English.'
            : 'Viết tất cả nội dung dành cho người dùng bằng tiếng Việt.';
        const raw = await this.deepSeek.json<unknown>(
          `Create a realistic learning roadmap. ${languageRule} Return title string and items array of {title, skill, durationWeeks integer 1-52, outcome, resourceUrl optional valid public http(s) URL}. Do not promise employment.`,
          {
            targetRole: role,
            existingSkills: profile.skills.map((entry) => entry.skill.name),
            background: profile.headline,
          },
        );
        return validateRoadmap(raw);
      },
    );
    const result = analysis.result as RoadmapResult;
    return this.repository.createRoadmap(userId, result.title, result.items);
  }

  async assistant(
    userId: string,
    message: string,
    locale: 'vi' | 'en' = 'vi',
  ) {
    const profile = await this.repository.findFreelancer(userId);
    return this.run(
      userId,
      AiTaskType.AI_ASSISTANT,
      message.slice(0, 300),
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Respond in English.'
            : 'Trả lời bằng tiếng Việt.';
        const raw = await this.deepSeek.json<unknown>(
          `You are Navi, a career assistant for job seekers. Use only the supplied profile and question, give practical career guidance, do not guarantee employment or invent user experience. Do not identify yourself with a company or product brand. Return JSON {answer:string,suggestions:string[]}. ${languageRule}`,
          {
            question: message,
            profile: {
              headline: profile.headline,
              bio: profile.bio,
              skills: profile.skills.map((item) => item.skill.name),
            },
          },
        );
        return validateAssistant(raw);
      },
    );
  }

  async draftJob(
    userId: string,
    role: string,
    requirements: string,
    locale: 'vi' | 'en' = 'vi',
  ) {
    const client = await this.repository.findClientProfile(userId);
    if (!client) throw new ForbiddenException('A client profile is required.');
    const result = await this.run(
      userId,
      AiTaskType.JD_DRAFT,
      role,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write the title and description in English. Keep skill names in their common industry form.'
            : 'Viết tiêu đề và mô tả bằng tiếng Việt. Giữ tên kỹ năng theo cách gọi phổ biến trong ngành.';
        const raw = await this.deepSeek.json<unknown>(
          `Draft a clear job description using only the employer-provided role and requirements. ${languageRule} Return JSON {title:string,description:string,skills:string[],salaryMin:number|null,salaryMax:number|null}. Do not invent salary or benefits. If salary was not provided, return null.`,
          { role, requirements, company: client.companyName },
        );
        return validateJobDraft(raw);
      },
    );
    return result.result;
  }

  async startMockInterview(
    userId: string,
    targetRole: string,
    locale: 'vi' | 'en' = 'vi',
  ) {
    const role = targetRole.trim().slice(0, 120);
    if (role.length < 2)
      throw new BadRequestException(
        'Target role must contain at least 2 characters.',
      );
    const profile = await this.repository.findFreelancer(userId);
    const result = await this.run(
      userId,
      AiTaskType.MOCK_INTERVIEW,
      role,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write the questions and competency labels in English.'
            : 'Viết câu hỏi và nhãn năng lực bằng tiếng Việt.';
        const raw = await this.deepSeek.json<unknown>(
          `Prepare a mock interview for the supplied role. ${languageRule} Return JSON {questions:[{question:string,competency:string}]} with 5-8 relevant questions. Do not claim to be a real employer.`,
          {
            targetRole: role,
            skills: profile.skills.map((item) => item.skill.name),
            background: profile.headline,
          },
        );
        return validateInterviewQuestions(raw);
      },
    );
    const questions = (result.result as { questions: unknown[] }).questions;
    return this.repository.createInterview(
      userId,
      role,
      questions as Prisma.InputJsonValue,
    );
  }

  async answerMockInterview(
    userId: string,
    id: string,
    questionIndex: number,
    answer: string,
  ) {
    await this.assertConsent(userId);
    const interview = await this.repository.findInterview(userId, id);
    if (!interview) throw new NotFoundException('Interview session not found.');
    if (interview.status !== 'IN_PROGRESS')
      throw new ConflictException('This interview is already completed.');
    const questions = Array.isArray(interview.questions)
      ? interview.questions
      : [];
    if (questionIndex < 0 || questionIndex >= questions.length)
      throw new BadRequestException('Question index is invalid.');
    const updated = await this.repository.addInterviewAnswer(
      userId,
      id,
      questionIndex,
      answer.trim(),
    );
    if (!updated)
      throw new ConflictException('This interview is already completed.');
    return updated;
  }

  async completeMockInterview(
    userId: string,
    id: string,
    locale: 'vi' | 'en' = 'vi',
  ) {
    const interview = await this.repository.findInterview(userId, id);
    if (!interview) throw new NotFoundException('Interview session not found.');
    if (interview.status !== 'IN_PROGRESS')
      throw new ConflictException('This interview is already completed.');
    const result = await this.run(
      userId,
      AiTaskType.MOCK_INTERVIEW,
      `Interview feedback: ${interview.targetRole}`,
      async () => {
        const languageRule =
          locale === 'en'
            ? 'Write all feedback in English.'
            : 'Viết toàn bộ nhận xét bằng tiếng Việt.';
        const raw = await this.deepSeek.json<unknown>(
          `Evaluate the supplied mock interview answers constructively. ${languageRule} Do not infer facts beyond answers. Return JSON {overall:string,score:integer 0-100,feedback:[{questionIndex:integer,strengths:string[],improvements:string[],sampleFollowUp:string}]}.`,
          {
            targetRole: interview.targetRole,
            questions: interview.questions,
            answers: interview.answers,
          },
        );
        return validateInterviewFeedback(raw);
      },
    );
    const feedback = result.result as Prisma.InputJsonValue;
    await this.repository.completeInterview(userId, id, feedback);
    return { id, status: 'COMPLETED', feedback };
  }

  listRoadmaps(userId: string) {
    return this.repository.listRoadmaps(userId);
  }

  createChatConversation(userId: string, mode: AccountMode, locale: 'vi' | 'en') {
    return this.chat.createChatConversation(userId, mode, locale);
  }

  listChatConversations(userId: string, mode: AccountMode) {
    return this.chat.listChatConversations(userId, mode);
  }

  chatMessages(userId: string, conversationId: string) {
    return this.chat.chatMessages(userId, conversationId);
  }

  deleteChatConversation(userId: string, conversationId: string) {
    return this.chat.deleteChatConversation(userId, conversationId);
  }

  setChatFeedback(userId: string, messageId: string, feedback: AiChatFeedback) {
    return this.chat.setChatFeedback(userId, messageId, feedback);
  }

  sendChatMessage(userId: string, conversationId: string, rawBody: string, locale: 'vi' | 'en',
                  onToken?: (token: string) => void, signal?: AbortSignal) {
    return this.chat.sendChatMessage(userId, conversationId, rawBody, locale, onToken, signal);
  }

  editChatMessage(userId: string, conversationId: string, messageId: string,
                  rawBody: string, locale: 'vi' | 'en') {
    return this.chat.editChatMessage(userId, conversationId, messageId, rawBody, locale);
  }

  retryChatMessage(userId: string, conversationId: string, locale: 'vi' | 'en') {
    return this.chat.retryChatMessage(userId, conversationId, locale);
  }
  async updateResult(
    userId: string,
    id: string,
    result: Record<string, unknown>,
  ) {
    const item = await this.repository.findAnalysis(userId, id);
    if (!item) throw new NotFoundException('AI result not found.');
    if (item.status !== AiTaskStatus.COMPLETED)
      throw new ConflictException('Only completed AI results can be edited.');
    let validated: unknown;
    if (item.task === AiTaskType.JOB_MATCH) {
      const requested = object(result);
      if (
        !Array.isArray(requested.recommendations) ||
        !['deepseek', 'system'].includes(String(requested.source))
      ) {
        invalidAiResult();
      }
      const candidateIds = Array.isArray(requested.recommendations)
        ? requested.recommendations.flatMap((entry: unknown) => {
            const row = entry as { jobId?: unknown };
            return typeof row?.jobId === 'string' ? [row.jobId] : [];
          })
        : [];
      const jobs = await this.repository.findOpenJobsByIds(candidateIds);
      const catalog = new Map(jobs.map((job) => [job.id, job]));
      validated = {
        recommendations: validateRecommendations(requested, catalog),
        source: requested.source === 'system' ? 'system' : 'deepseek',
      };
    } else {
      validated = validateTaskResult(item.task, result);
    }
    return this.repository.saveEditedResult(
      id,
      validated as Prisma.InputJsonValue,
    );
  }

  history(userId: string, page = 1, limit = 20) {
    return this.repository.history(userId, page, limit);
  }

  private async run<T>(
    userId: string,
    task: AiTaskType,
    inputSummary: string,
    action: () => Promise<T>,
    resumeId?: string,
  ) {
    await this.assertConsent(userId);
    const quota = Number(this.config.get<string>('AI_DAILY_QUOTA', '10'));
    if (!Number.isInteger(quota) || quota < 1)
      throw new ServiceUnavailableException(
        'AI daily quota is not configured correctly.',
      );
    if (!(await this.repository.reserveDailyQuota(userId, quota)))
      throw new HttpException(
        'The daily AI request limit has been reached.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const record = await this.repository.createAnalysis({
      userId,
      task,
      resumeId,
      inputSummary,
    });
    try {
      const result = await action();
      return await this.repository.updateAnalysis(record.id, result);
    } catch (error) {
      await this.repository
        .failAnalysis(record.id, error)
        .catch(() => undefined);
      throw error;
    }
  }

  private async assertConsent(userId: string) {
    const consent = await this.repository.findConsent(userId);
    const expectedVersion = this.config.get<string>(
      'AI_CONSENT_VERSION',
      '2026-10-v1',
    );
    if (!consent || consent.revokedAt || consent.version !== expectedVersion) {
      throw new ConflictException(
        'Review and accept the current AI data consent before using AI features.',
      );
    }
  }
}
