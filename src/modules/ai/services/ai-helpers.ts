import { ServiceUnavailableException } from '@nestjs/common';
import { AiTaskType, Prisma } from '@prisma/client';

export type Recommendation = { jobId: string; score: number; reason: string };
type JobPreferences = {
  desiredPosition: string;
  workLocation: string;
  personalizedRecommendationsConsent: boolean;
  flexibleLocations: boolean;
  skills: string[];
  experience: string;
  salaryBand: string;
  industry: string;
  companyCountry: string;
  employmentType: string;
};

export function asJobPreferences(
  value: Prisma.JsonValue | null | undefined,
): JobPreferences | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const list = Array.isArray(row.skills)
    ? row.skills.filter((item): item is string => typeof item === 'string')
    : [];
  return {
    desiredPosition:
      typeof row.desiredPosition === 'string' ? row.desiredPosition : '',
    workLocation: typeof row.workLocation === 'string' ? row.workLocation : '',
    personalizedRecommendationsConsent:
      row.personalizedRecommendationsConsent === true,
    flexibleLocations: row.flexibleLocations === true,
    skills: list,
    experience: typeof row.experience === 'string' ? row.experience : 'ANY',
    salaryBand: typeof row.salaryBand === 'string' ? row.salaryBand : 'ANY',
    industry: typeof row.industry === 'string' ? row.industry : '',
    companyCountry:
      typeof row.companyCountry === 'string' ? row.companyCountry : '',
    employmentType:
      typeof row.employmentType === 'string' ? row.employmentType : 'ANY',
  };
}

export function recommendationPreferences(preferences: JobPreferences) {
  // Gender is deliberately excluded from personalization and all model input.
  return {
    desiredPosition: preferences.desiredPosition,
    workLocation: preferences.workLocation,
    flexibleLocations: preferences.flexibleLocations,
    skills: preferences.skills,
    experience: preferences.experience,
    salaryBand: preferences.salaryBand,
    industry: preferences.industry,
    companyCountry: preferences.companyCountry,
    employmentType: preferences.employmentType,
  };
}

export function matchesJobPreferences(
  job: {
    category?: string;
    location?: string | null;
    isRemote?: boolean;
    minExperienceMonths?: number | null;
    salaryMin?: unknown;
    salaryMax?: unknown;
    currency?: string;
    employmentType?: string | null;
    organization?: {
      industry?: string | null;
      countryCode?: string | null;
    } | null;
    locations?: Array<{
      city?: string | null;
      region?: string | null;
      countryCode?: string | null;
      workArrangement?: string;
    }>;
  },
  preferences: JobPreferences,
  category: 'FREELANCE' | 'EMPLOYMENT' | 'ALL',
) {
  const jobCategory = job.category ?? category;
  if (category !== 'ALL' && jobCategory !== category) return false;
  if (
    !preferences.flexibleLocations &&
    !isAnyLocation(preferences.workLocation)
  ) {
    const target = normalizeRecommendationText(preferences.workLocation);
    const jobPlaces = [
      job.location ?? '',
      ...(job.locations ?? []).flatMap((place) => [
        place.city ?? '',
        place.region ?? '',
      ]),
    ]
      .map(normalizeRecommendationText)
      .filter(Boolean);
    if (
      !jobPlaces.some(
        (place) => place.includes(target) || target.includes(place),
      )
    )
      return false;
  }
  if (preferences.companyCountry.trim()) {
    const desiredCountry = normalizeRecommendationText(
      preferences.companyCountry,
    );
    const countryCode = (job.organization?.countryCode ?? '').toUpperCase();
    const countryMatches =
      countryCode === desiredCountry.toUpperCase() ||
      (countryCode === 'VN' &&
        ['viet nam', 'vietnam'].includes(desiredCountry));
    if (!countryMatches) return false;
  }
  if (preferences.industry.trim()) {
    if (
      !job.organization?.industry ||
      !normalizeRecommendationText(job.organization.industry).includes(
        normalizeRecommendationText(preferences.industry),
      )
    )
      return false;
  }
  if (jobCategory === 'EMPLOYMENT') {
    if (preferences.experience !== 'ANY') {
      const experience = job.minExperienceMonths;
      if (experience == null) return false;
      const bounds: Record<string, [number, number | null]> = {
        NO_EXPERIENCE: [0, 0],
        UNDER_1_YEAR: [1, 11],
        '1_YEAR': [12, 23],
        '2_YEARS': [24, 35],
        '3_YEARS': [36, 47],
        '4_YEARS': [48, 59],
        '5_YEARS': [60, 71],
        OVER_5_YEARS: [72, null],
      };
      const range = bounds[preferences.experience];
      if (
        range &&
        (experience < range[0] || (range[1] != null && experience > range[1]))
      )
        return false;
    }
    if (preferences.employmentType === 'REMOTE') {
      const remote =
        job.isRemote === true ||
        (job.locations ?? []).some(
          (place) => place.workArrangement === 'REMOTE',
        );
      if (!remote) return false;
    } else if (preferences.employmentType !== 'ANY') {
      // TEMPORARY and OTHER do not map to the current persisted employment types.
      if (
        !['FULL_TIME', 'PART_TIME', 'INTERNSHIP'].includes(
          preferences.employmentType,
        )
      )
        return false;
      if (job.employmentType !== preferences.employmentType) return false;
    }
    if (preferences.salaryBand !== 'ANY') {
      if ((job.currency ?? 'VND').toUpperCase() !== 'VND') return false;
      const minimum = numericAmount(job.salaryMin);
      const maximum = numericAmount(job.salaryMax);
      if (preferences.salaryBand === 'NEGOTIABLE') {
        if (minimum != null || maximum != null) return false;
      } else {
        const [low, high] = salaryBandBounds(preferences.salaryBand);
        if (low == null || high == null) return false;
        if (
          (maximum != null && maximum < low) ||
          (minimum != null && minimum > high)
        )
          return false;
        if (minimum == null && maximum == null) return false;
      }
    }
  }
  return true;
}

function salaryBandBounds(value: string): [number | null, number | null] {
  const ranges: Record<string, [number, number | null]> = {
    UNDER_10M: [0, 9_999_999],
    '10_15M': [10_000_000, 15_000_000],
    '15_20M': [15_000_000, 20_000_000],
    '20_25M': [20_000_000, 25_000_000],
    '25_30M': [25_000_000, 30_000_000],
    '30_50M': [30_000_000, 50_000_000],
    OVER_50M: [50_000_001, null],
  };
  return ranges[value] ?? [null, null];
}

function numericAmount(value: unknown): number | null {
  if (value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function isAnyLocation(value: string) {
  const normalized = normalizeRecommendationText(value);
  return (
    ['any', 'all', 'tat ca', 'toan quoc', 'viet nam', 'vietnam'].includes(
      normalized,
    ) || normalized.startsWith('tat ca ')
  );
}

function normalizeRecommendationText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export type RoadmapResult = {
  title: string;
  items: Array<{
    title: string;
    skill: string;
    durationWeeks: number;
    outcome: string;
    resourceUrl?: string;
  }>;
};

export function validateCvAnalysis(value: unknown) {
  const data = object(value);
  if (
    typeof data.summary !== 'string' ||
    !Array.isArray(data.skills) ||
    !Array.isArray(data.strengths) ||
    !Array.isArray(data.improvements) ||
    !integerIn(data.score, 0, 100)
  )
    invalidAiResult();
  const skills = data.skills.map((entry) => {
    const skill = object(entry);
    if (
      typeof skill.name !== 'string' ||
      !integerIn(skill.level, 1, 5) ||
      typeof skill.evidence !== 'string'
    )
      invalidAiResult();
    return {
      name: clean(skill.name, 80),
      level: skill.level,
      evidence: clean(skill.evidence, 500),
    };
  });
  return {
    summary: clean(data.summary, 3000),
    skills: skills.slice(0, 50),
    strengths: stringList(data.strengths, 20, 500),
    improvements: stringList(data.improvements, 20, 500),
    score: data.score,
  };
}

export function validateSkillAssessment(value: unknown) {
  const data = object(value);
  if (
    !Array.isArray(data.skills) ||
    !Array.isArray(data.missingSkills) ||
    !Array.isArray(data.advice)
  )
    invalidAiResult();
  const skills = data.skills.map((entry) => {
    const skill = object(entry);
    if (
      typeof skill.name !== 'string' ||
      !integerIn(skill.level, 1, 5) ||
      typeof skill.confidence !== 'number' ||
      skill.confidence < 0 ||
      skill.confidence > 1 ||
      typeof skill.evidence !== 'string'
    )
      invalidAiResult();
    return {
      name: clean(skill.name, 80),
      level: skill.level,
      confidence: skill.confidence,
      evidence: clean(skill.evidence, 500),
    };
  });
  return {
    skills: skills.slice(0, 50),
    missingSkills: stringList(data.missingSkills, 30, 100),
    advice: stringList(data.advice, 20, 500),
  };
}

export function validateRecommendations(
  value: unknown,
  jobs: Map<string, unknown>,
): Recommendation[] {
  const data = object(value);
  if (!Array.isArray(data.recommendations)) invalidAiResult();
  const result: Recommendation[] = [];
  const seen = new Set<string>();
  for (const entry of data.recommendations.slice(0, 20)) {
    const recommendation = object(entry);
    if (
      typeof recommendation.jobId !== 'string' ||
      !integerIn(recommendation.score, 0, 100) ||
      typeof recommendation.reason !== 'string'
    )
      invalidAiResult();
    if (!jobs.has(recommendation.jobId) || seen.has(recommendation.jobId))
      continue;
    seen.add(recommendation.jobId);
    result.push({
      jobId: recommendation.jobId,
      score: recommendation.score,
      reason: clean(recommendation.reason, 600),
    });
  }
  return result;
}

export function validateRoadmap(value: unknown): RoadmapResult {
  const data = object(value);
  if (
    typeof data.title !== 'string' ||
    !Array.isArray(data.items) ||
    data.items.length < 1 ||
    data.items.length > 30
  )
    invalidAiResult();
  const items = data.items.map((entry) => {
    const item = object(entry);
    if (
      typeof item.title !== 'string' ||
      typeof item.skill !== 'string' ||
      !integerIn(item.durationWeeks, 1, 52) ||
      typeof item.outcome !== 'string'
    )
      invalidAiResult();
    const row: RoadmapResult['items'][number] = {
      title: clean(item.title, 160),
      skill: clean(item.skill, 100),
      durationWeeks: item.durationWeeks,
      outcome: clean(item.outcome, 1000),
    };
    if (item.resourceUrl !== undefined) {
      if (typeof item.resourceUrl !== 'string') invalidAiResult();
      try {
        const url = new URL(item.resourceUrl);
        if (!['http:', 'https:'].includes(url.protocol)) invalidAiResult();
        row.resourceUrl = url.toString();
      } catch {
        invalidAiResult();
      }
    }
    return row;
  });
  return { title: clean(data.title, 200), items };
}

export function validateTaskResult(task: AiTaskType, value: unknown) {
  if (task === AiTaskType.CV_ANALYSIS) return validateCvAnalysis(value);
  if (task === AiTaskType.SKILL_ASSESSMENT)
    return validateSkillAssessment(value);
  if (task === AiTaskType.LEARNING_ROADMAP) return validateRoadmap(value);
  if (task === AiTaskType.JOB_MATCH) {
    const data = object(value);
    if (
      !Array.isArray(data.recommendations) ||
      !['deepseek', 'system'].includes(String(data.source))
    )
      invalidAiResult();
    return data;
  }
  if (task === AiTaskType.AI_ASSISTANT) return validateAssistant(value);
  if (task === AiTaskType.JD_DRAFT) return validateJobDraft(value);
  if (task === AiTaskType.MOCK_INTERVIEW) {
    const data = object(value);
    if (Array.isArray(data.questions)) return validateInterviewQuestions(data);
    return validateInterviewFeedback(data);
  }
  invalidAiResult();
}

export function validateAssistant(value: unknown) {
  const data = object(value);
  if (typeof data.answer !== 'string' || !Array.isArray(data.suggestions))
    invalidAiResult();
  return {
    answer: clean(data.answer, 5000),
    suggestions: stringList(data.suggestions, 10, 300),
  };
}

export function validateJobDraft(value: unknown) {
  const data = object(value);
  if (
    typeof data.title !== 'string' ||
    typeof data.description !== 'string' ||
    !Array.isArray(data.skills)
  )
    invalidAiResult();
  const salaryMin: unknown = data.salaryMin;
  const salaryMax: unknown = data.salaryMax;
  if (
    (salaryMin !== null && (typeof salaryMin !== 'number' || salaryMin < 0)) ||
    (salaryMax !== null && (typeof salaryMax !== 'number' || salaryMax < 0))
  )
    invalidAiResult();
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax)
    invalidAiResult();
  return {
    title: clean(data.title, 160),
    description: clean(data.description, 8000),
    skills: stringList(data.skills, 30, 80),
    salaryMin,
    salaryMax,
  };
}

export function validateInterviewQuestions(value: unknown) {
  const data = object(value);
  if (
    !Array.isArray(data.questions) ||
    data.questions.length < 3 ||
    data.questions.length > 10
  )
    invalidAiResult();
  return {
    questions: data.questions.map((entry: unknown) => {
      const row = object(entry);
      if (
        typeof row.question !== 'string' ||
        typeof row.competency !== 'string'
      )
        invalidAiResult();
      return {
        question: clean(row.question, 1000),
        competency: clean(row.competency, 120),
      };
    }),
  };
}

export function validateInterviewFeedback(value: unknown) {
  const data = object(value);
  if (
    typeof data.overall !== 'string' ||
    !integerIn(data.score, 0, 100) ||
    !Array.isArray(data.feedback) ||
    data.feedback.length > 10
  )
    invalidAiResult();
  return {
    overall: clean(data.overall, 2000),
    score: data.score,
    feedback: data.feedback.map((entry: unknown) => {
      const row = object(entry);
      if (
        !integerIn(row.questionIndex, 0, 9) ||
        !Array.isArray(row.strengths) ||
        !Array.isArray(row.improvements) ||
        typeof row.sampleFollowUp !== 'string'
      )
        invalidAiResult();
      return {
        questionIndex: row.questionIndex,
        strengths: stringList(row.strengths, 8, 300),
        improvements: stringList(row.improvements, 8, 300),
        sampleFollowUp: clean(row.sampleFollowUp, 500),
      };
    }),
  };
}

export function object(value: unknown): Record<string, any> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    invalidAiResult();
  return value as Record<string, any>;
}
function stringList(value: unknown[], maxItems: number, maxLength: number) {
  if (value.length > maxItems || value.some((item) => typeof item !== 'string'))
    invalidAiResult();
  return value.map((item) => clean(item as string, maxLength));
}
export function clean(value: string, maxLength: number) {
  return stripControls(value).trim().slice(0, maxLength);
}
export function stripControls(value: string) {
  return Array.from(value)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code > 0x1f || code === 0x09 || code === 0x0a || code === 0x0d;
    })
    .join('');
}
function integerIn(value: unknown, min: number, max: number): value is number {
  return (
    Number.isInteger(value) &&
    (value as number) >= min &&
    (value as number) <= max
  );
}
export function normalizeSkill(value: string) {
  return value
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}
export function invalidAiResult(): never {
  throw new ServiceUnavailableException(
    'The AI provider returned a response that does not match the required schema.',
  );
}
