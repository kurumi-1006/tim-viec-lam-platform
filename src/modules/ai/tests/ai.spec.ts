import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AccountMode, AiTaskType, Prisma } from '@prisma/client';
import { AiService } from '../services/ai.service';
import { DeepSeekService } from '../services/deepseek.service';
import {
  chatStreamSystemPrompt,
  chatSystemPrompt,
  removeProductBrand,
} from '../services/ai-chat-helpers';

describe('Navi identity', () => {
  it('uses Navi and never includes a product brand in either chat prompt', () => {
    for (const prompt of [
      chatSystemPrompt(AccountMode.FREELANCER, 'vi'),
      chatStreamSystemPrompt(AccountMode.FREELANCER, 'en'),
    ]) {
      expect(prompt).toContain('Navi');
      expect(prompt).toContain('Do not mention any product or company brand');
      expect(prompt).not.toContain('Tìm Việc Làm career assistant');
    }
  });

  it('removes the product name from generated answers and suggestions', () => {
    expect(removeProductBrand('Tìm Việc Làm helps you find jobs.', 'en')).toBe(
      'the platform helps you find jobs.',
    );
    expect(removeProductBrand('Xin chào Tìm Việc Làm.', 'vi')).toBe(
      'Xin chào nền tảng.',
    );
    expect(removeProductBrand('I am Kuru Mee assistant.', 'en')).toBe(
      'I am the platform assistant.',
    );
    expect(removeProductBrand('Tìm Việc Làm đang tuyển.', 'vi')).toBe(
      'nền tảng đang tuyển.',
    );
    expect(removeProductBrand('Tim Viec Lam has new jobs.', 'en')).toBe(
      'the platform has new jobs.',
    );
  });
});

describe('DeepSeekService', () => {
  const config = {
    get: (key: string, fallback?: string) =>
      ({
        DEEPSEEK_API_KEY: 'unit-test-key',
        DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
        DEEPSEEK_MODEL: 'deepseek-flash',
      })[key] ?? fallback,
  } as ConfigService;

  function createService(content?: string, failure?: Error) {
    const service = new DeepSeekService(config);
    const create = jest
      .fn()
      .mockImplementation(() =>
        failure
          ? Promise.reject(failure)
          : Promise.resolve({ choices: [{ message: { content } }] }),
      );
    (service as unknown as { client: unknown }).client = {
      chat: { completions: { create } },
    };
    return { service, create };
  }

  it('accepts a valid JSON object returned by the model', async () => {
    const { service, create } = createService('{"summary":"Good CV"}');
    await expect(service.json('Analyze', { text: 'cv' })).resolves.toEqual({
      summary: 'Good CV',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'deepseek-flash',
        response_format: { type: 'json_object' },
      }),
    );
  });

  it('rejects malformed JSON from the model as a service error', async () => {
    const { service } = createService('not json');
    await expect(service.json('Analyze', {})).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('maps provider timeouts to a service error', async () => {
    const { service } = createService(undefined, new Error('timeout'));
    await expect(service.json('Analyze', {})).rejects.toThrow(
      'DeepSeek is unavailable',
    );
  });
});

describe('AiService consent, output validation and job fallback', () => {
  const openJob = {
    id: 'job-existing',
    category: 'EMPLOYMENT',
    title: 'NestJS API',
    description: 'Build API',
    type: 'FIXED',
    employmentType: 'FULL_TIME',
    location: 'Hà Nội',
    isRemote: false,
    currency: 'VND',
    budgetMin: 100,
    budgetMax: 200,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-02'),
    skills: [{ skill: { name: 'NestJS' } }],
    client: { companyName: 'Example Company' },
  };
  const profile = {
    id: 'profile-1',
    headline: 'Backend developer',
    bio: '',
    skills: [{ skill: { name: 'NestJS' } }],
    jobPreferences: {
      desiredPosition: 'Backend Developer',
      gender: 'FEMALE',
      workLocation: 'Hà Nội',
      flexibleLocations: false,
      skills: ['NestJS'],
      experience: 'ANY',
      salaryBand: 'ANY',
      industry: '',
      companyCountry: '',
      employmentType: 'ANY',
      personalizedRecommendationsConsent: true,
    },
  };

  function createAi(
    overrides: Record<string, unknown> = {},
    modelResult: unknown = {
      recommendations: [{ jobId: openJob.id, score: 90, reason: 'Skill fit' }],
    },
  ) {
    const repository = {
      findConsent: jest
        .fn()
        .mockResolvedValue({ version: 'v1', revokedAt: null }),
      reserveDailyQuota: jest.fn().mockResolvedValue(true),
      createAnalysis: jest.fn().mockResolvedValue({ id: 'analysis-1' }),
      updateAnalysis: jest.fn((_id: string, result: unknown) =>
        Promise.resolve({ id: 'analysis-1', result }),
      ),
      failAnalysis: jest.fn().mockResolvedValue(undefined),
      findAnalysis: jest.fn(),
      saveEditedResult: jest.fn(),
      findChatConversation: jest.fn(),
      beginChatTurn: jest.fn(),
      listChatMessages: jest.fn(),
      candidateChatContext: jest.fn(),
      completeChatTurn: jest.fn(),
      releaseChatTurn: jest.fn(),
      findFreelancer: jest.fn().mockResolvedValue(profile),
      findOpenJobs: jest.fn().mockResolvedValue([openJob]),
      findRecentJobMatches: jest.fn().mockResolvedValue([]),
      ...overrides,
    };
    const deepSeek = {
      json: jest
        .fn<Promise<unknown>, [string, unknown]>()
        .mockResolvedValue(modelResult),
      isConfigured: jest.fn().mockReturnValue(false),
    };
    const storage = { put: jest.fn(), delete: jest.fn() };
    const config = {
      get: (key: string, fallback?: string) =>
        key === 'AI_CONSENT_VERSION'
          ? 'v1'
          : key === 'AI_DAILY_QUOTA'
            ? '10'
            : fallback,
    };
    const service = new AiService(
      repository as never,
      storage as never,
      deepSeek as never,
      config as never,
    );
    return { service, repository, deepSeek, storage };
  }

  it('requires current consent before sending data to AI', async () => {
    const { service, deepSeek } = createAi({
      findConsent: jest.fn().mockResolvedValue(null),
    });
    await expect(service.recommendJobs('user-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(deepSeek.json).not.toHaveBeenCalled();
  });

  it('drafts employer content in the requested language without inventing salary', async () => {
    const generatedDraft = {
      title: 'Frontend Engineer',
      description: 'Build accessible hiring experiences with the product team.',
      skills: ['React', 'TypeScript'],
      salaryMin: null,
      salaryMax: null,
    };
    const { service, deepSeek } = createAi(
      {
        findClientProfile: jest.fn().mockResolvedValue({
          companyName: 'Example Company',
        }),
      },
      generatedDraft,
    );

    await expect(
      service.draftJob(
        'employer-1',
        'Frontend Engineer',
        'Build accessible interfaces and collaborate with product designers.',
        'en',
      ),
    ).resolves.toEqual(generatedDraft);

    expect(deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Write the title and description in English.'),
      {
        role: 'Frontend Engineer',
        requirements:
          'Build accessible interfaces and collaborate with product designers.',
        company: 'Example Company',
      },
    );
  });

  it('localizes roadmap, interview, and CV analysis prompts for the selected web language', async () => {
    const roadmapResult = {
      title: 'Backend plan',
      items: [
        {
          title: 'Build an API',
          skill: 'NestJS',
          durationWeeks: 4,
          outcome: 'A tested service',
        },
      ],
    };
    const roadmapAi = createAi(
      { createRoadmap: jest.fn().mockResolvedValue({ id: 'roadmap-1' }) },
      roadmapResult,
    );
    await roadmapAi.service.roadmap('candidate-1', 'Backend Developer', 'vi');
    expect(roadmapAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Viết tất cả nội dung dành cho người dùng bằng tiếng Việt.'),
      expect.objectContaining({ targetRole: 'Backend Developer' }),
    );

    const interviewAi = createAi(
      { createInterview: jest.fn().mockResolvedValue({ id: 'interview-1' }) },
      { questions: [{ question: 'Describe an API you designed.', competency: 'Design' }, { question: 'How do you test it?', competency: 'Testing' }, { question: 'How do you monitor it?', competency: 'Operations' }] },
    );
    await interviewAi.service.startMockInterview(
      'candidate-1',
      'Backend Developer',
      'en',
    );
    expect(interviewAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Write the questions and competency labels in English.'),
      expect.objectContaining({ targetRole: 'Backend Developer' }),
    );

    const feedbackAi = createAi(
      {
        findInterview: jest.fn().mockResolvedValue({
          targetRole: 'Backend Developer',
          status: 'IN_PROGRESS',
          questions: [{ question: 'How do you test an API?', competency: 'Testing' }],
          answers: [{ questionIndex: 0, answer: 'I write automated tests.' }],
        }),
        completeInterview: jest.fn().mockResolvedValue(undefined),
      },
      {
        overall: 'Good start.',
        score: 75,
        feedback: [
          {
            questionIndex: 0,
            strengths: ['Mentions automated tests'],
            improvements: ['Name specific test layers'],
            sampleFollowUp: 'Which layer would you add first?',
          },
        ],
      },
    );
    await feedbackAi.service.completeMockInterview(
      'candidate-1',
      'interview-1',
      'vi',
    );
    expect(feedbackAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Viết toàn bộ nhận xét bằng tiếng Việt.'),
      expect.objectContaining({ targetRole: 'Backend Developer' }),
    );

    const resumeAi = createAi(
      {
        findResume: jest.fn().mockResolvedValue({
          id: 'resume-1',
          fileName: 'resume.pdf',
          extractedText: 'A software engineer with several years of experience.',
        }),
      },
      {
        summary: 'Strong engineering profile.',
        skills: [{ name: 'TypeScript', level: 4, evidence: 'Project work' }],
        strengths: ['Clear technical experience'],
        improvements: ['Add measurable outcomes'],
        score: 82,
      },
    );
    await resumeAi.service.analyzeCv('candidate-1', 'resume-1', 'en');
    expect(resumeAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Write all explanatory text in English.'),
      { cvText: 'A software engineer with several years of experience.' },
    );

    const skillAi = createAi(
      {
        findFreelancer: jest.fn().mockResolvedValue({
          ...profile,
          resumes: [],
          portfolio: [
            {
              title: 'Quilcuno',
              description: 'Discord bot programmed by Python.',
              skills: ['Python', 'API', 'MongoDB'],
            },
          ],
        }),
      },
      {
        skills: [
          {
            name: 'TypeScript',
            level: 4,
            confidence: 0.85,
            evidence: 'Used in several projects',
          },
        ],
        missingSkills: ['Testing'],
        advice: ['Add a project demonstrating automated testing.'],
      },
    );
    await skillAi.service.assessSkills('candidate-1', 'vi');
    expect(skillAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining(
        'Viết phần bằng chứng và lời khuyên bằng tiếng Việt.',
      ),
      expect.objectContaining({
        evidence: expect.any(String),
        portfolio: [
          {
            title: 'Quilcuno',
            description: 'Discord bot programmed by Python.',
            skills: ['Python', 'API', 'MongoDB'],
          },
        ],
      }),
    );

    const assistantAi = createAi(
      {},
      { answer: 'Bắt đầu bằng một dự án nhỏ.', suggestions: ['Cập nhật CV'] },
    );
    await assistantAi.service.assistant(
      'candidate-1',
      'Tôi nên chuẩn bị phỏng vấn thế nào?',
      'vi',
    );
    expect(assistantAi.deepSeek.json).toHaveBeenCalledWith(
      expect.stringContaining('Trả lời bằng tiếng Việt.'),
      expect.objectContaining({ question: 'Tôi nên chuẩn bị phỏng vấn thế nào?' }),
    );
  });

  it('marks consent from an older policy version as not currently granted', async () => {
    const { service } = createAi({
      findConsent: jest.fn().mockResolvedValue({
        version: 'older-policy',
        revokedAt: null,
        consentedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    });

    await expect(service.getConsent('user-1')).resolves.toMatchObject({
      consented: false,
      version: 'older-policy',
      requiredVersion: 'v1',
    });
  });

  it('requires a completed opted-in recommendation profile before loading jobs', async () => {
    const { service, repository, deepSeek } = createAi({
      findFreelancer: jest.fn().mockResolvedValue({
        ...profile,
        jobPreferences: {
          ...profile.jobPreferences,
          personalizedRecommendationsConsent: false,
        },
      }),
    });
    await expect(
      service.recommendJobs('user-1', 'vi', 'EMPLOYMENT'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.findOpenJobs).not.toHaveBeenCalled();
    expect(deepSeek.json).not.toHaveBeenCalled();
  });

  it('preserves the pre-existing all-category career recommendation endpoint', async () => {
    const { service } = createAi({
      findFreelancer: jest
        .fn()
        .mockResolvedValue({ ...profile, jobPreferences: null }),
    });
    await expect(service.recommendJobs('user-1')).resolves.toMatchObject({
      source: 'deepseek',
    });
  });

  it('scopes recommendations to the requested category and saved location preference', async () => {
    const otherLocation = {
      ...openJob,
      id: 'other-location',
      location: 'Đà Nẵng',
    };
    const { service, repository } = createAi({
      findOpenJobs: jest.fn().mockResolvedValue([openJob, otherLocation]),
    });
    const result = await service.recommendJobs('user-1', 'vi', 'EMPLOYMENT');
    expect(repository.findOpenJobs).toHaveBeenCalledWith(
      'user-1',
      'profile-1',
      'EMPLOYMENT',
    );
    expect(result.items.map((item) => item.job.id)).toEqual([openJob.id]);
  });

  it('sends job preferences to ranking without sending gender', async () => {
    const { service, deepSeek } = createAi();
    await service.recommendJobs('user-1', 'vi', 'EMPLOYMENT');
    const rawInput: unknown = deepSeek.json.mock.calls[0]?.[1];
    if (rawInput === null || typeof rawInput !== 'object') {
      throw new Error('DeepSeek input must be an object.');
    }
    const input = rawInput as {
      jobPreferences: Record<string, unknown>;
      profile: Record<string, unknown>;
    };
    expect(input.jobPreferences).toMatchObject({
      desiredPosition: 'Backend Developer',
      workLocation: 'Hà Nội',
    });
    expect(input.jobPreferences).not.toHaveProperty('gender');
    expect(input.profile).not.toHaveProperty('gender');
  });

  it('rejects a second AI chat turn while the conversation generation lease is held', async () => {
    const { service, repository, deepSeek } = createAi({
      findChatConversation: jest.fn().mockResolvedValue({
        id: 'conversation-1',
        mode: AccountMode.FREELANCER,
      }),
      beginChatTurn: jest.fn().mockResolvedValue({ status: 'busy' }),
      listChatMessages: jest.fn(),
      candidateChatContext: jest.fn(),
      completeChatTurn: jest.fn(),
    });

    await expect(
      service.sendChatMessage(
        'candidate-1',
        'conversation-1',
        'Find remote jobs',
        'en',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.listChatMessages).not.toHaveBeenCalled();
    expect(repository.candidateChatContext).not.toHaveBeenCalled();
    expect(repository.completeChatTurn).not.toHaveBeenCalled();
    expect(deepSeek.json).not.toHaveBeenCalled();
  });

  it('does not generate an AI chat answer after the conversation rate limit is reached', async () => {
    const { service, repository, deepSeek } = createAi({
      findChatConversation: jest.fn().mockResolvedValue({
        id: 'conversation-1',
        mode: AccountMode.FREELANCER,
      }),
      beginChatTurn: jest.fn().mockResolvedValue({ status: 'rate_limited' }),
      listChatMessages: jest.fn(),
      candidateChatContext: jest.fn(),
      completeChatTurn: jest.fn(),
    });

    try {
      await service.sendChatMessage(
        'candidate-1',
        'conversation-1',
        'Find remote jobs',
        'en',
      );
      fail('Expected the AI chat rate limit to reject the request.');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
    }
    expect(repository.listChatMessages).not.toHaveBeenCalled();
    expect(repository.candidateChatContext).not.toHaveBeenCalled();
    expect(repository.completeChatTurn).not.toHaveBeenCalled();
    expect(deepSeek.json).not.toHaveBeenCalled();
  });

  it('releases only the generation lease acquired by a failed completion', async () => {
    const generationLock = new Date('2026-11-20T00:01:30.000Z');
    const { service, repository } = createAi({
      findChatConversation: jest.fn().mockResolvedValue({
        id: 'conversation-1',
        mode: AccountMode.FREELANCER,
      }),
      beginChatTurn: jest.fn().mockResolvedValue({
        status: 'ok',
        conversation: { mode: AccountMode.FREELANCER },
        userMessage: { body: 'Find remote jobs', role: 'USER' },
        generationLock,
      }),
      listChatMessages: jest
        .fn()
        .mockResolvedValue([{ role: 'USER', body: 'Find remote jobs' }]),
      candidateChatContext: jest.fn().mockResolvedValue({ jobs: [] }),
      completeChatTurn: jest
        .fn()
        .mockRejectedValue(new ConflictException('The lease was reclaimed.')),
      releaseChatTurn: jest.fn().mockResolvedValue({ count: 1 }),
    });

    await expect(
      service.sendChatMessage(
        'candidate-1',
        'conversation-1',
        'Find remote jobs',
        'en',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.releaseChatTurn).toHaveBeenCalledWith(
      'conversation-1',
      generationLock,
    );
  });

  it('formats verified Prisma decimal ranges into related job cards', async () => {
    const question = 'Find remote jobs';
    const generationLock = new Date('2026-11-20T00:01:30.000Z');
    const { service, repository } = createAi({
      findChatConversation: jest.fn().mockResolvedValue({
        id: 'conversation-1',
        mode: AccountMode.FREELANCER,
      }),
      beginChatTurn: jest.fn().mockResolvedValue({
        status: 'ok',
        conversation: { mode: AccountMode.FREELANCER },
        userMessage: { body: question, role: 'USER' },
        generationLock,
      }),
      listChatMessages: jest
        .fn()
        .mockResolvedValue([{ role: 'USER', body: question }]),
      candidateChatContext: jest.fn().mockResolvedValue({
        jobs: [
          {
            id: 'job-1',
            title: 'Backend engineer',
            salaryMin: new Prisma.Decimal('20000000.5'),
            salaryMax: new Prisma.Decimal('35000000.75'),
            currency: 'VND',
            client: { companyName: 'Example Company' },
            isRemote: true,
            skills: [{ skill: { name: 'NestJS' } }],
          },
          {
            id: 'job-2',
            title: 'Invalid legacy data',
            salaryMin: { unexpected: 'object' },
            salaryMax: { unexpected: 'object' },
            currency: { unexpected: 'object' },
            client: { companyName: { unexpected: 'object' } },
          },
        ],
      }),
      completeChatTurn: jest.fn().mockResolvedValue({ id: 'assistant-1' }),
    });

    const result = await service.sendChatMessage(
      'candidate-1',
      'conversation-1',
      question,
      'en',
    );

    expect(result.relatedJobs).toEqual([
      {
        id: 'job-1',
        title: 'Backend engineer',
        company: 'Example Company',
        location: null,
        isRemote: true,
        skills: ['NestJS'],
        compensation: '20000000.5–35000000.75 VND',
      },
      {
        id: 'job-2',
        title: 'Invalid legacy data',
        company: '',
        location: null,
        isRemote: false,
        skills: [],
        compensation: null,
      },
    ]);
    expect(repository.completeChatTurn).toHaveBeenCalledWith(
      'conversation-1',
      generationLock,
      expect.any(String),
      expect.objectContaining({ relatedJobs: result.relatedJobs }),
    );
  });

  it('rejects a resume whose bytes do not match its declared content type', async () => {
    const { service, storage } = createAi();
    const file = {
      mimetype: 'application/pdf',
      size: 12,
      buffer: Buffer.from('not a PDF file'),
      originalname: 'resume.pdf',
    } as Express.Multer.File;

    await expect(service.uploadResume('user-1', file)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('keeps recommendations limited to real open jobs and validates scores', async () => {
    const { service } = createAi(
      {},
      {
        recommendations: [
          { jobId: openJob.id, score: 91, reason: 'Skills fit' },
          { jobId: 'invented', score: 100, reason: 'Not real' },
        ],
      },
    );
    const output = await service.recommendJobs('user-1');
    expect(output).toEqual({
      items: [
        {
          job: openJob,
          score: 91,
          reason: 'Skills fit',
          matchedSkills: ['NestJS'],
        },
      ],
      source: 'deepseek',
    });
  });

  it('uses deterministic skill ranking when DeepSeek is unavailable', async () => {
    const { service, deepSeek } = createAi();
    deepSeek.json.mockRejectedValue(new ServiceUnavailableException());
    const output = await service.recommendJobs('user-1');
    expect(output.source).toBe('system');
    expect(output.items[0]).toMatchObject({ job: openJob, score: 80 });
  });

  it('uses the saved target role in the deterministic fallback score', async () => {
    const targetRoleJob = {
      ...openJob,
      id: 'role-fit',
      title: 'Backend Developer',
    };
    const { service, deepSeek } = createAi({
      findOpenJobs: jest.fn().mockResolvedValue([targetRoleJob]),
    });
    deepSeek.json.mockRejectedValue(new ServiceUnavailableException());
    const output = await service.recommendJobs('user-1');
    expect(output.items[0]).toMatchObject({ job: targetRoleJob, score: 100 });
    expect(output.items[0].reason).toContain('vị trí mong muốn');
  });

  it('uses the deterministic path after the per-account daily AI quota is reached', async () => {
    const { service, repository, deepSeek } = createAi({
      reserveDailyQuota: jest.fn().mockResolvedValue(false),
    });
    const output = await service.recommendJobs('user-1');
    expect(output.source).toBe('system');
    expect(repository.createAnalysis).not.toHaveBeenCalled();
    expect(deepSeek.json).not.toHaveBeenCalled();
  });

  it('validates edited output with the task-specific schema', async () => {
    const { service, repository } = createAi({
      findAnalysis: jest.fn().mockResolvedValue({
        id: 'a1',
        userId: 'user-1',
        task: AiTaskType.CV_ANALYSIS,
        status: 'COMPLETED',
      }),
      saveEditedResult: jest.fn(),
    });
    await expect(
      service.updateResult('user-1', 'a1', { summary: 'ok' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.saveEditedResult).not.toHaveBeenCalled();
  });
});
